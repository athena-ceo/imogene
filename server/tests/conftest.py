# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""The tests use a database of their own, built by the migrations as the real one is."""

import os
from io import BytesIO

import psycopg
import pytest
from database import fresh, url

NAME = "imogene_test" + os.environ.get("TEST_PART", "")  # parts of the tests can run side by side
os.environ["DATABASE_URL"] = url(NAME)
os.environ["INVITED_ONLY"] = "false"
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
def member(browser):
    global _count
    _count += 1
    b = browser()
    b.email = f"person{_count}@example.com"
    assert b.post("/api/account", json={"name": "Someone", "email": b.email, "password": "correct horse"}).status_code == 201
    return b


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
