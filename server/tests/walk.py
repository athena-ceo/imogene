# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""The server of the browser tests: the real one, with the stand-in for Claude at its side."""

from app.main import app

from .claude import router

app.include_router(router, prefix="/claude")
