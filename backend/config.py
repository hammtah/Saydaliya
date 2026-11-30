"""Configuration serveur : aucune adresse de base ou information secrète par défaut."""

import os
from pathlib import Path

QUERIES_DIR = Path(__file__).resolve().parents[1] / "queries"


def database_url() -> str | None:
    return os.environ.get("DATABASE_URL") or None
