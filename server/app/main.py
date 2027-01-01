# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import asyncio
import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from sqlalchemy import text

from . import account, album, creatures, described, evolutions, island, journey, leaving, life, people, photos, playground, pond, seabed
from .account import Database
from .db import Sessions

log = logging.getLogger("uvicorn.error")


def _sweep() -> None:
    with Sessions() as db:
        leaving.sweep(db)


@asynccontextmanager
async def _running(_: FastAPI) -> AsyncIterator[None]:
    async def often() -> None:
        while True:
            try:
                await asyncio.to_thread(_sweep)
            except Exception:  # the next one may do better
                log.exception("Visitors who left were not forgotten")
            await asyncio.sleep(6 * 3600)

    sweeping = asyncio.create_task(often())
    yield
    sweeping.cancel()


app = FastAPI(title="Imogene", lifespan=_running, docs_url="/api/docs", openapi_url="/api/openapi.json")
for part in (account, leaving, photos, evolutions, island, seabed, creatures, described, life, album, journey, playground, pond, people):
    app.include_router(part.router)


@app.get("/api/health")
def health(db: Database) -> dict[str, str]:
    db.execute(text("select 1"))
    return {"status": "ok"}
