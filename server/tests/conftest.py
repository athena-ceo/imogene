# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""The tests use a database of their own, built by the migrations as the real one is."""

import os
import socket
import threading
import time
from io import BytesIO

import claude
import psycopg
import pytest
import uvicorn
from database import fresh, url
from fastapi import FastAPI

NAME = "imogene_test" + os.environ.get("TEST_PART", "")  # parts of the tests can run side by side
os.environ["DATABASE_URL"] = url(NAME)
os.environ["ANTHROPIC_API_KEY"] = ""  # nothing here may reach the real Claude


@pytest.fixture(scope="session")
def app(tmp_path_factory):
    try:
        fresh(NAME)
    except psycopg.OperationalError as e:
        pytest.fail(f"The tests need Postgres: run ./imogene.sh db ({e})")
    from app.main import app
    from app.settings import settings

    settings.photos = tmp_path_factory.mktemp("photos")
    return app


@pytest.fixture
def browser(app):
    """Opens browsers, each with its own cookies."""
    from fastapi.testclient import TestClient

    return lambda: TestClient(app, base_url="https://testserver")


@pytest.fixture
def visitor(browser):
    return browser()


_count = 0


@pytest.fixture
def join(browser):
    """Opens accounts, each in a browser of its own."""

    def new():
        global _count
        _count += 1
        b = browser()
        b.email = f"person{_count}@example.com"
        assert b.post("/api/account", json={"name": "Someone", "email": b.email, "password": "correct horse"}).status_code == 201
        return b

    return new


@pytest.fixture
def member(join):
    return join()


@pytest.fixture
def someone(join):
    """Another member."""
    return join()


@pytest.fixture
def picture():
    """A photo file, with a place hidden in it as a phone does."""
    from PIL import Image

    def make(width=60, height=40, format="JPEG", turned=False):
        image = Image.new("RGB", (width, height), "teal")
        exif = Image.Exif()
        exif[0x010F] = "SecretCamera"
        exif.get_ifd(0x8825)[1] = "N"
        if turned:
            exif[0x0112] = 6
        out = BytesIO()
        image.save(out, format, exif=exif)
        return out.getvalue()

    return make


@pytest.fixture(scope="session")
def address():
    """Where the stand-in for Claude answers."""
    app = FastAPI()
    app.include_router(claude.router)
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        port = s.getsockname()[1]
    server = uvicorn.Server(uvicorn.Config(app, port=port, log_level="error"))
    threading.Thread(target=server.run, daemon=True).start()
    until = time.monotonic() + 10
    while not server.started:
        assert time.monotonic() < until, "The stand-in for Claude did not start"
        time.sleep(0.02)
    yield f"http://127.0.0.1:{port}"
    server.should_exit = True


@pytest.fixture
def words(app, address, monkeypatch):
    from app.settings import settings

    monkeypatch.setenv("ANTHROPIC_BASE_URL", address)
    monkeypatch.setattr(settings, "anthropic_api_key", "test")
    claude.asked.clear()
    return settings
