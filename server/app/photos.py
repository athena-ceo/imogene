# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""Photos. Each is redrawn on arrival, which leaves behind its location and everything else hidden in the file. The pictures
of the album arrive and are kept the same way."""

from collections.abc import Iterable
from io import BytesIO
from pathlib import Path
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, UploadFile
from fastapi.responses import FileResponse
from PIL import Image, ImageOps
from pydantic import BaseModel
from sqlalchemy import Select, delete, select
from sqlalchemy.orm import Session

from .account import Database, Known, Member
from .history import noted
from .models import Evolution, Generation, Individual, Kept, Person, Photo
from .refusals import refuse
from .settings import settings

router = APIRouter(prefix="/api/photos", tags=["photos"])
MOST_BYTES = 30 * 1024 * 1024
MOST_PIXELS = 100_000_000
PLAIN = "(free (look photo))"  # the image that shows a photo as it is
LONGEST = 4096  # the largest picture every graphics card accepts


class PhotoOut(BaseModel):
    id: UUID
    width: int
    height: int


def _file(photo: UUID) -> Path:
    return settings.photos / f"{photo}.jpg"


def forget(photos: Iterable[UUID]) -> None:
    for id in photos:
        _file(id).unlink(missing_ok=True)


def plain(photo: UUID) -> Select[tuple[UUID]]:
    """The images that show a photo as it is."""
    of = select(Individual.id).join(Generation).join(Evolution)
    return of.where(Evolution.photo_id == photo, Individual.formula == PLAIN)


def mine(db: Session, person: Person, id: UUID) -> Photo:
    photo = db.get(Photo, id)
    if photo is None or photo.person_id != person.id:
        raise refuse(404, "photo_missing")
    return photo


def received(file: UploadFile, longest: int = LONGEST) -> Image.Image:
    """The picture in a file that was sent, and nothing else of it."""
    data = file.file.read(MOST_BYTES + 1)
    if len(data) > MOST_BYTES:
        raise refuse(413, "photo_large")
    try:
        with Image.open(BytesIO(data), formats=("JPEG", "PNG", "WEBP", "TIFF")) as source:
            if source.width * source.height > MOST_PIXELS:
                raise refuse(413, "photo_large")
            image = ImageOps.exif_transpose(source).convert("RGB")
    except (OSError, ValueError, SyntaxError, Image.DecompressionBombError):
        raise refuse(415, "photo_unreadable") from None
    image.thumbnail((longest, longest), Image.Resampling.LANCZOS)
    image.info.clear()
    return image


def store(id: UUID, image: Image.Image) -> None:
    settings.photos.mkdir(parents=True, exist_ok=True)
    image.save(_file(id), quality=92)


def sent(id: UUID) -> FileResponse:
    """What is kept under an id never changes; only its owner's browser may keep it."""
    return FileResponse(_file(id), headers={"Cache-Control": "private, max-age=86400"})


@router.post("", status_code=201)
def add(file: UploadFile, db: Database, person: Member) -> PhotoOut:
    image = received(file)
    photo = Photo(person_id=person.id, width=image.width, height=image.height)
    db.add(photo)
    db.flush()
    store(photo.id, image)
    noted(db, person, "brought")
    db.commit()
    return PhotoOut.model_validate(photo, from_attributes=True)


@router.get("")
def list_photos(db: Database, person: Known) -> list[PhotoOut]:
    found = db.scalars(select(Photo).where(Photo.person_id == person.id).order_by(Photo.created.desc()))
    return [PhotoOut.model_validate(p, from_attributes=True) for p in found]


@router.get("/{id}")
def show(id: UUID, db: Database, person: Known) -> FileResponse:
    mine(db, person, id)
    return sent(id)


@router.delete("/{id}", status_code=204)
def remove(id: UUID, db: Database, person: Known) -> None:
    photo = mine(db, person, id)
    db.execute(delete(Kept).where(Kept.individual_id.in_(plain(id))))  # nothing is left of it to wear
    db.delete(photo)
    db.commit()
    forget([id])
