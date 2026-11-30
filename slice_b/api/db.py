"""Database access for the API (one short connection per request, like the scripts do)."""

import os

import psycopg

DATABASE_URL = os.environ.get(
    "DATABASE_URL", "postgresql://pharma:pharma@localhost:5432/pharmacy"
)


def get_conn():
    """FastAPI dependency: opens a connection for the request, closes it afterwards."""
    with psycopg.connect(DATABASE_URL) as conn:
        yield conn


def rows_as_dicts(cursor):
    """Turn the rows of a cursor into a list of {column: value} dicts (JSON-friendly)."""
    columns = [c.name for c in cursor.description]
    return [dict(zip(columns, row)) for row in cursor.fetchall()]
