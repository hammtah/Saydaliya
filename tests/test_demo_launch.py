"""Launcher unit tests: no Docker, Kafka, DB or package installation."""
from contextlib import redirect_stdout
import importlib.util
import io
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from demo.realistic import DemoProject

spec = importlib.util.spec_from_file_location("dev_launcher", ROOT / "scripts" / "dev.py")
dev = importlib.util.module_from_spec(spec)
spec.loader.exec_module(dev)


class DemoLaunchTests(unittest.TestCase):
    def setUp(self):
        self.project = DemoProject("night-pharmacy-demo-test-123456abcdef", 55439, 59099)
        self.addCleanup(self.project.close)
        self.db = {"host": "127.0.0.1", "port": 55439, "dbname": "pharmacy_demo",
                   "user": "demo", "password": "demo", "connect_timeout": 3}
        for name, value in (("connection_parameters", self.db), ("broker_address", "127.0.0.1:59099")):
            mocked = patch.object(self.project, name, return_value=value)
            mocked.start()
            self.addCleanup(mocked.stop)

    def test_api_injects_both_owned_targets_without_printing_password(self):
        with patch("subprocess.call", return_value=0) as call, redirect_stdout(io.StringIO()) as out:
            self.assertEqual(self.project.launch("api"), 0)
        args, kwargs = call.call_args
        self.assertIn("--no-access-log", args[0])
        self.assertIn("127.0.0.1", args[0])
        self.assertEqual(kwargs["env"]["KAFKA_BOOTSTRAP"], "127.0.0.1:59099")
        self.assertIn(":55439/pharmacy_demo", kwargs["env"]["DATABASE_URL"])
        self.assertNotIn("GROUP_ID", kwargs["env"])
        self.assertNotIn("demo:demo", out.getvalue())
        self.assertNotIn("postgresql://", out.getvalue())

    def test_missing_empty_or_foreign_target_prevents_any_child(self):
        original = self.project.process_env()
        cases = []
        for key in ("DATABASE_URL", "KAFKA_BOOTSTRAP"):
            for value in (None, "", " ", "foreign"):
                bad = dict(original)
                if value is None:
                    del bad[key]
                else:
                    bad[key] = value
                cases.append(bad)
        for env in cases:
            for role in ("api", "consumer", "confirmations-consumer"):
                with self.subTest(role=role), patch.object(self.project, "process_env", return_value=env), \
                        patch("subprocess.call") as call, self.assertRaises(ValueError):
                    self.project.launch(role)
                call.assert_not_called()

    def test_consumers_have_distinct_groups_and_scripts(self):
        groups = []
        for role, folder in (("consumer", "load"), ("confirmations-consumer", "confirm")):
            with patch("subprocess.call", return_value=0) as call, redirect_stdout(io.StringIO()):
                self.project.launch(role)
            self.assertIn(str(ROOT / folder / "consumer.py"), call.call_args.args[0])
            groups.append(call.call_args.kwargs["env"]["GROUP_ID"])
        self.assertEqual(groups, [self.project.project + "-consumer", self.project.project + "-confirmations"])

    def test_stopped_or_foreign_services_refuse_before_launch(self):
        for name in ("connection_parameters", "broker_address"):
            with patch.object(self.project, name, side_effect=ValueError("REFUSED: unavailable")), \
                    patch("subprocess.call") as call, self.assertRaises(ValueError):
                self.project.launch("confirmations-consumer")
            call.assert_not_called()

    def test_foreign_project_is_refused_before_launch(self):
        self.project.project = "personal"
        with patch("subprocess.call") as call, self.assertRaises(ValueError):
            self.project.launch("confirmations-consumer")
        call.assert_not_called()

    def test_launcher_delegates_instead_of_using_inherited_connections(self):
        with patch.dict("os.environ", {"DATABASE_URL": "foreign", "KAFKA_BOOTSTRAP": "foreign"}), \
                patch.object(dev, "ensure_venv"), patch.object(dev, "run") as run:
            dev.backend()
            self.assertEqual(run.call_args.args[0], dev.DEMO + ["api", "--host", "0.0.0.0", "--port", "8001"])
            dev.demo_consumer(True)
            self.assertEqual(run.call_args.args[0], dev.DEMO + ["confirmations-consumer"])

    def test_diagnostic_has_no_password_and_does_not_launch(self):
        from demo import realistic
        with patch.object(realistic, "DemoProject", return_value=self.project), \
                patch("subprocess.call") as call, redirect_stdout(io.StringIO()) as out:
            self.assertEqual(realistic.main(["env"]), 0)
        call.assert_not_called()
        self.assertIn("127.0.0.1:59099", out.getvalue())
        self.assertNotIn("demo:demo", out.getvalue())


if __name__ == "__main__":
    unittest.main(verbosity=2)
