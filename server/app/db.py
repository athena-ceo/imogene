# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
from collections.abc import Iterator

from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from .settings import settings

engine = create_engine(settings.database_url, pool_pre_ping=True)
Sessions = sessionmaker(engine, expire_on_commit=False)


def database() -> Iterator[Session]:
    with Sessions() as db:
        yield db
