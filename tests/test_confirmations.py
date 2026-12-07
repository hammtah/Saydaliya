"""Confirmations: pure unit tests, optional fresh protected PostGIS/Kafka project.

No existing broker/database, no real OSM, phone number or external HTTP call.
"""
import argparse
from datetime import datetime, timedelta, timezone
import json
import os
from pathlib import Path
import signal
import socket
import subprocess
import sys
import tempfile
import time
import unittest
from unittest.mock import MagicMock, patch
import uuid

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from confirm import consumer
from demo.realistic import DemoProject, require_project


def event(**updates):
    return {"event_id": str(uuid.uuid4()), "pharmacy_id": 1, "status": "closed",
            "confirmed_at": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"), **updates}


def invalid_payloads():
    result = [None, b"", b"\xff", b"PRIVATE_SENTINEL", b"[]", b"null", b"{}"]
    for field, values in (
            ("status", [{}, [], 42, None, True, "PRIVATE_SENTINEL"]),
            ("pharmacy_id", [{}, [], None, True, 1.5, "1", 2**40]),
            ("event_id", [{}, [], None, 42, "PRIVATE_SENTINEL"]),
            ("confirmed_at", [None, {}, "PRIVATE_SENTINEL", "2026-01-01Z",
                              "2026-01-01T00:00:00+01:00Z", "9999-01-01T00:00:00Z"])):
        result.extend(json.dumps(event(**{field: value})).encode() for value in values)
    return result


def message(raw):
    msg = MagicMock()
    msg.value.return_value = raw
    msg.partition.return_value = 1
    msg.offset.return_value = 2
    msg.key.side_effect = AssertionError("Do not inspect/log an untrusted key")
    return msg


class ConfirmationUnitTests(unittest.TestCase):
    def test_valid_utc_event_and_sql_range(self):
        row = consumer.validate(json.dumps(event()).encode())
        self.assertIsInstance(row["event_id"], uuid.UUID)
        self.assertEqual(row["confirmed_at"].utcoffset(), timedelta(0))
        # Existing SQL demo IDs may be negative; the FK checks actual existence.
        self.assertEqual(consumer.validate(json.dumps(event(pharmacy_id=-24001)).encode())["pharmacy_id"], -24001)

    def test_every_invalid_shape_is_a_bad_message_not_a_crash(self):
        for raw in invalid_payloads():
            with self.subTest(raw_type=type(raw).__name__), self.assertRaises(consumer.BadMessage):
                consumer.validate(raw)

    def test_invalid_messages_are_skipped_with_generic_logs_only(self):
        conn = MagicMock()
        with self.assertLogs(consumer.log, level="WARNING") as logs:
            for raw in invalid_payloads():
                consumer.handle(message(raw), conn)
        conn.execute.assert_not_called()
        text = "\n".join(logs.output)
        self.assertIn("topic=confirmations partition=1 offset=2", text)
        self.assertNotIn("PRIVATE_SENTINEL", text)
        self.assertNotIn("raw=", text)
        self.assertNotIn("key=", text)

    def test_duplicate_and_unknown_pharmacy_do_not_crash_or_expose_payload(self):
        import psycopg
        conn = MagicMock()
        conn.execute.return_value.rowcount = 0
        with self.assertLogs(consumer.log, level="INFO") as logs:
            consumer.handle(message(json.dumps(event()).encode()), conn)
        self.assertIn("duplicate_event", "\n".join(logs.output))
        conn.execute.side_effect = psycopg.errors.ForeignKeyViolation("PRIVATE_SENTINEL")
        with self.assertLogs(consumer.log, level="WARNING") as logs:
            consumer.handle(message(json.dumps(event()).encode()), conn)
        self.assertIn("unknown_pharmacy", "\n".join(logs.output))
        self.assertNotIn("PRIVATE_SENTINEL", "\n".join(logs.output))
        self.assertIn("ON CONFLICT (event_id) DO NOTHING", consumer.INSERT_SQL)

    def test_outage_retries_without_logging_exception_or_committing_first(self):
        import psycopg
        broker = MagicMock()
        msg = message(json.dumps(event()).encode())
        msg.error.return_value = None
        broker.poll.return_value = msg
        connection = MagicMock()
        connection.closed = False
        def commit(**_):
            consumer.running = False
        broker.commit.side_effect = commit
        with patch("confluent_kafka.Consumer", return_value=broker), patch.object(consumer, "running", True), \
                patch.object(consumer.signal, "signal"), patch.object(consumer.time, "sleep"), \
                patch.object(consumer, "connect_db", side_effect=[psycopg.OperationalError("PRIVATE_SENTINEL"), connection]), \
                self.assertLogs(consumer.log, level="INFO") as logs:
            consumer.main()
        broker.commit.assert_called_once_with(message=msg, asynchronous=False)
        self.assertNotIn("PRIVATE_SENTINEL", "\n".join(logs.output))

    def test_test_environment_refuses_demo_and_foreign_names_before_any_resource(self):
        for name in ("night-pharmacy-demo-casablanca", "personal", "pharmacy-garden"):
            with patch.object(DemoProject, "__init__") as init, self.assertRaises(ValueError):
                ConfirmationEnvironment(name, 55439, 59099)
            init.assert_not_called()

    def test_timeout_stops_only_the_command_created_by_this_test(self):
        project = ConfirmationEnvironment("night-pharmacy-demo-test-123456abcdef", 55439, 59099)
        try:
            child = MagicMock(pid=24680)
            child.communicate.side_effect = [subprocess.TimeoutExpired("test", 1), ("", "")]
            with patch("subprocess.Popen", return_value=child), patch("subprocess.run") as stop, \
                    patch("os.killpg", create=True) as kill, self.assertRaises(RuntimeError):
                project.run("docker", "version", timeout=1)
            if os.name == "nt":
                self.assertEqual(stop.call_args.args[0], ["taskkill", "/PID", "24680", "/T", "/F"])
                kill.assert_not_called()
            else:
                kill.assert_called_once_with(24680, signal.SIGTERM)
                stop.assert_not_called()
        finally:
            project.close()

    def test_changed_test_namespace_refuses_any_subprocess(self):
        project = ConfirmationEnvironment("night-pharmacy-demo-test-123456abcdef", 55439, 59099)
        try:
            project.project = "night-pharmacy-demo-casablanca"
            with patch("subprocess.Popen") as child, self.assertRaises(ValueError):
                project.run("docker", "version")
            child.assert_not_called()
        finally:
            project.close()

    def test_process_exit_during_windows_stop_is_not_a_cleanup_failure(self):
        child = MagicMock(pid=24680)
        child.poll.side_effect = [None, 0]
        with patch("os.name", "nt"), patch("subprocess.run", return_value=MagicMock(returncode=255)) as stop:
            stop_test_process(child)
        self.assertEqual(stop.call_args.args[0], ["taskkill", "/PID", "24680", "/T", "/F"])
        child.wait.assert_called_once_with(timeout=20)


class ConfirmationEnvironment(DemoProject):
    def __init__(self, project, db_port, kafka_port):
        require_project(project, test_only=True)  # Before files, Docker, network or DB.
        super().__init__(project, db_port, kafka_port)
        self.test_compose = None

    def run(self, *args, timeout=180):
        require_project(self.project, test_only=True)
        process = subprocess.Popen(args, cwd=ROOT, env=self.env, text=True,
            encoding="utf-8", errors="replace", stdout=subprocess.PIPE, stderr=subprocess.PIPE,
            **({"creationflags": subprocess.CREATE_NO_WINDOW} if os.name == "nt" else {"start_new_session": True}))
        try:
            stdout, _ = process.communicate(timeout=timeout)
        except subprocess.TimeoutExpired:
            # On Windows, killing docker.exe alone leaves its Compose plugin
            # holding the output pipes. Stop only this command's own process tree.
            if os.name == "nt":
                subprocess.run(["taskkill", "/PID", str(process.pid), "/T", "/F"], capture_output=True, timeout=15)
            else:
                os.killpg(process.pid, signal.SIGTERM)
            process.communicate(timeout=15)
            raise RuntimeError("Isolated test command timed out") from None
        if process.returncode:
            raise RuntimeError("Isolated test command failed")
        return stdout

    def compose(self, *args):
        require_project(self.project, test_only=True)
        if self.test_compose is None:
            return super().compose(*args)
        self.env.update(REALISTIC_PROJECT=self.project, DEMO_POSTGRES_PORT=str(self.db_port),
                        DEMO_KAFKA_PORT=str(self.kafka_port))
        return self.run("docker", "compose", "--project-name", self.project,
                        "--env-file", str(self.empty_env), "-f", str(self.test_compose), *args, timeout=240)

    def start(self):
        require_project(self.project, test_only=True)
        # Java CLI readiness can exceed 10s on a loaded Docker Desktop. Keep the
        # real healthcheck, ownership checks and --wait; change only this NEW test
        # project's generated configuration, never either checked-in Compose file.
        config = json.loads(super().compose("config", "--format", "json"))
        config["services"]["kafka"]["healthcheck"]["timeout"] = "60s"
        self.test_compose = Path(self.temp.name) / "confirmations-compose.json"
        self.test_compose.write_text(json.dumps(config), encoding="utf-8")
        print("TEST ONLY: Kafka healthcheck timeout=60s; all ownership/readiness guards retained.", flush=True)
        return super().start()

    def guard(self):
        require_project(self.project, test_only=True)
        return super().guard()


def wait_for(check, timeout=60):
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        value = check()
        if value:
            return value
        time.sleep(0.2)
    raise AssertionError("Timed out waiting for isolated confirmation processing")


def stop_test_process(process):
    """Only the Popen tree created by this test, including the Windows venv shim."""
    if process.poll() is None:
        if os.name == "nt":
            stopped = subprocess.run(["taskkill", "/PID", str(process.pid), "/T", "/F"],
                                     capture_output=True, timeout=20)
            if stopped.returncode and process.poll() is None:
                raise RuntimeError("Could not stop the test-owned process")
        else:
            try:
                os.killpg(process.pid, signal.SIGTERM)
            except ProcessLookupError:
                pass
    process.wait(timeout=20)


class ConfirmationIntegrationTests(unittest.TestCase):
    project = None

    def test_api_kafka_consumer_database_view_and_invalid_messages(self):
        from fastapi.testclient import TestClient
        from confluent_kafka import Consumer, Producer, TopicPartition, ConsumerGroupTopicPartitions, KafkaException
        from confluent_kafka.admin import AdminClient, OffsetSpec
        from backend.main import app
        from backend.features import confirmation_producer as producer
        project = self.project
        if project is None:
            self.skipTest("Use --integration for the protected PostGIS/Kafka test")
        require_project(project.project, test_only=True)
        env = project.process_env()
        project.validate_process_env(env)
        with project.connect() as conn:
            self.assertEqual(conn.execute("SELECT count(*) FROM confirmations").fetchone(), (0,))
            for id_ in (1, 2, 3, 4):
                conn.execute("""INSERT INTO pharmacies(id,name,address,phone,geom)
                    VALUES (%s,%s,'Adresse fictive',NULL,ST_SetSRID(ST_MakePoint(-7.62,33.59),4326)::geography)""",
                             (id_, f"CONFIRMATION FICTIVE {id_}"))
                conn.execute("""INSERT INTO duty_rota(pharmacy_id,starts_at,ends_at,source)
                    VALUES (%s,now()-interval '1 hour',now()+interval '11 hours','simulator')""", (id_,))
            def unchanged_data():
                return conn.execute("SELECT (SELECT jsonb_agg(p ORDER BY id) FROM pharmacies p),"
                                    "(SELECT jsonb_agg(d ORDER BY id) FROM duty_rota d)").fetchone()
            before = unchanged_data()
            admin = AdminClient({"bootstrap.servers": env["KAFKA_BOOTSTRAP"], "log_level": 0})
            audit = Consumer({"bootstrap.servers": env["KAFKA_BOOTSTRAP"], "group.id": project.project+"-audit",
                              "enable.auto.commit": False, "enable.auto.offset.store": False, "log_level": 0})
            audit.assign([TopicPartition("confirmations", p, 0) for p in range(3)])
            command = [sys.executable, "-B", str(ROOT/"demo"/"realistic.py"), "--project", project.project,
                       "confirmations-consumer"]
            with tempfile.TemporaryFile(mode="w+t", encoding="utf-8") as logs:
                process = subprocess.Popen(command, cwd=ROOT, env=project.env, stdout=logs, stderr=logs,
                    **({"creationflags": subprocess.CREATE_NO_WINDOW} if os.name == "nt" else {"start_new_session": True}))
                try:
                    group = project.project+"-confirmations"
                    def consumer_ready():
                        if process.poll() is not None:
                            raise AssertionError("Protected test consumer exited during startup")
                        try:
                            description = admin.describe_consumer_groups([group], request_timeout=5)[group].result(timeout=8)
                        except (KafkaException, TimeoutError):
                            return False
                        return any(tp.topic == "confirmations" for member in description.members if member.assignment
                                   for tp in member.assignment.topic_partitions)
                    # Startup includes the real Docker ownership checks. Wait for
                    # assignment before measuring message processing, not a fixed sleep.
                    print("Waiting for protected test consumer assignment...", flush=True)
                    wait_for(consumer_ready, timeout=180)
                    with patch.dict(os.environ, {"DATABASE_URL": env["DATABASE_URL"]}), \
                            patch.object(producer, "BOOTSTRAP_SERVERS", env["KAFKA_BOOTSTRAP"]), \
                            patch.object(producer, "_producer", None), TestClient(app) as api:
                        response = api.post("/confirmations", json={"pharmacy_id": 1, "status": "closed"})
                        self.assertEqual(response.status_code, 202)
                        closed_id = response.json()["event_id"]
                        closed = wait_for(lambda: conn.execute("SELECT confirmed_at FROM confirmations WHERE event_id=%s", (closed_id,)).fetchone())
                        self.assertEqual(conn.execute("SELECT count(*) FROM v_open_now WHERE id=1").fetchone(), (0,))
                        first = wait_for(lambda: audit.poll(0.2))
                        self.assertIsNone(first.error())
                        payload = json.loads(first.value())
                        self.assertEqual(first.key(), b"1")
                        self.assertEqual(set(payload), {"event_id", "pharmacy_id", "status", "confirmed_at"})
                        self.assertEqual(payload["event_id"], closed_id)
                        self.assertTrue(payload["confirmed_at"].endswith("Z"))
                        uuid.UUID(payload["event_id"])
                        producer.publish_confirmation(payload)  # Exact duplicate, same UUID.
                        # The producer stamps whole seconds; guarantee a strictly newer open.
                        wait_for(lambda: datetime.now(timezone.utc) >= closed[0]+timedelta(seconds=1), timeout=5)
                        reopened = api.post("/confirmations", json={"pharmacy_id": 1, "status": "open"})
                        self.assertEqual(reopened.status_code, 202)
                        open_id = reopened.json()["event_id"]
                        opened = wait_for(lambda: conn.execute("SELECT confirmed_at FROM confirmations WHERE event_id=%s", (open_id,)).fetchone())
                        self.assertGreater(opened[0], closed[0])
                        self.assertEqual(conn.execute("SELECT count(*) FROM v_open_now WHERE id=1").fetchone(), (1,))
                        self.assertEqual(conn.execute("SELECT count(*) FROM confirmations WHERE event_id=%s", (closed_id,)).fetchone(), (1,))
                        sender = Producer({"bootstrap.servers": env["KAFKA_BOOTSTRAP"], "acks": "all", "log_level": 0})
                        invalid = invalid_payloads() + [json.dumps(event(pharmacy_id=2147483647)).encode()]
                        for raw in invalid:
                            sender.produce("confirmations", partition=first.partition(), key=b"PRIVATE_SENTINEL", value=raw)
                        # A valid marker in the same partition proves the consumer continued.
                        marker = event(pharmacy_id=2, status="open")
                        sender.produce("confirmations", partition=first.partition(), key=b"2", value=json.dumps(marker).encode())
                        self.assertEqual(sender.flush(15), 0)
                        wait_for(lambda: conn.execute("SELECT 1 FROM confirmations WHERE event_id=%s", (marker["event_id"],)).fetchone())
                        highs = {tp.partition: f.result(timeout=10).offset for tp, f in admin.list_offsets(
                            {TopicPartition("confirmations", p): OffsetSpec.latest() for p in range(3)}, request_timeout=8).items()}
                        def all_committed():
                            offsets = admin.list_consumer_group_offsets([ConsumerGroupTopicPartitions(group)], request_timeout=8)[group].result(timeout=10)
                            committed = {tp.partition: tp.offset for tp in offsets.topic_partitions}
                            return all(committed.get(p, -1) >= end for p, end in highs.items() if end)
                        wait_for(all_committed)
                        self.assertEqual(conn.execute("SELECT count(*) FROM confirmations").fetchone(), (3,))
                        self.assertEqual(unchanged_data(), before)
                        self.assertIsNone(process.poll())
                        print("PASS isolated API -> Kafka -> consumer -> confirmations; duplicate, closed/open, invalid messages, offsets and other data preserved.", flush=True)
                finally:
                    audit.close()
                    stop_test_process(process)
                    logs.seek(0)
                    output = logs.read()
                    for line in output.splitlines():
                        if line.startswith(("Demo project=", "FAIL demo:")):
                            print(line, flush=True)
                    self.assertNotIn("PRIVATE_SENTINEL", output)
                    self.assertNotIn("raw=", output)
                    self.assertIn("SKIPPED", output)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--integration", action="store_true")
    parser.add_argument("--project", default="night-pharmacy-demo-test-"+uuid.uuid4().hex[:12])
    args = parser.parse_args()
    require_project(args.project, test_only=True)
    runner = unittest.TextTestRunner(verbosity=2)
    result = runner.run(unittest.defaultTestLoader.loadTestsFromTestCase(ConfirmationUnitTests))
    if not result.wasSuccessful():
        return 1
    if not args.integration:
        print("NOT RUN: protected PostGIS/Kafka integration (--integration).")
        return 0
    ports = []
    while len(ports) < 2:
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            port = sock.getsockname()[1]
            if port not in ports:
                ports.append(port)
    project = ConfirmationEnvironment(args.project, *ports)
    baseline = None
    failed = False
    try:
        baseline = project.resources()
        if any(project.owned_resources().values()):
            raise RuntimeError("REFUSED: test namespace is not empty")
        print("Starting protected confirmation test:", project.project, flush=True)
        project.start()
        ConfirmationIntegrationTests.project = project
        failed = not runner.run(unittest.defaultTestLoader.loadTestsFromTestCase(ConfirmationIntegrationTests)).wasSuccessful()
    except Exception as exc:
        failed = True
        print("FAIL isolated integration:", type(exc).__name__, file=sys.stderr)
    finally:
        try:
            if project.attempted_start:
                project.remove()
            if baseline is not None:
                after = project.resources()
                if any(not baseline[k] <= after[k] for k in baseline):
                    raise RuntimeError("Pre-existing resource disappeared")
                print("PASS cleanup: only test-owned resources removed; all pre-existing resources preserved.")
        except Exception as exc:
            failed = True
            print("FAIL isolated cleanup:", type(exc).__name__, file=sys.stderr)
        project.close()
    return int(failed)


if __name__ == "__main__":
    raise SystemExit(main())
