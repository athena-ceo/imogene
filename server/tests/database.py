# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""A database made afresh by the migrations, for the server's tests and for those of the whole application."""

import os
import subprocess
import sys
from pathlib import Path

import psycopg

SERVER = os.environ.get("TEST_DATABASE", "postgresql://imogene:imogene@localhost:5470")


def url(name: str) -> str:
    return f"{SERVER.replace('postgresql:', 'postgresql+psycopg:')}/{name}"


def fresh(name: str) -> None:
    with psycopg.connect(f"{SERVER}/postgres", autocommit=True, connect_timeout=5) as db:
        db.execute(f"drop database if exists {name} with (force)")
        db.execute(f"create database {name}")
    env = {**os.environ, "DATABASE_URL": url(name)}
    subprocess.run([sys.executable, "-m", "alembic", "upgrade", "head"], cwd=Path(__file__).parent.parent, check=True, env=env)


def execute(statement: str, **values: object):
    """On the database of the application being tested."""
    from app.db import engine
    from sqlalchemy import text

    with engine.begin() as db:
        return db.execute(text(statement), values)


if __name__ == "__main__":  # a server for the browser tests, with nothing in it: python tests/database.py 8072 most
    import tempfile

    port, which = sys.argv[1:]
    name = f"imogene_walk_{which}"
    fresh(name)
    settings = {"DATABASE_URL": url(name), "PHOTOS": tempfile.mkdtemp(), "SECURE_COOKIES": "false", "CONTACT": "help@example.com"}
    settings |= {"ANTHROPIC_API_KEY": "test", "ANTHROPIC_BASE_URL": f"http://127.0.0.1:{port}/claude"}
    os.chdir(Path(__file__).parent.parent)
    os.execvpe(sys.executable, [sys.executable, "-m", "uvicorn", "tests.walk:app", "--port", port], {**os.environ, **settings})
