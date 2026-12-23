# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""What is done from the server's own computer, by ./imogene.sh:
python -m app.command invite "Ana" prints the code of a new invitation; admin ana@example.com makes an admin."""

import sys

from sqlalchemy import select
from sqlalchemy.orm import Session

from .account import invite
from .db import engine
from .models import Person


def make_admin(db: Session, email: str) -> None:
    person = db.scalar(select(Person).where(Person.email == email.strip().lower()))
    if person is None:
        raise SystemExit(f"No account has the address {email}: open one first")
    person.admin = True
    db.commit()


if __name__ == "__main__":
    with Session(engine) as db:
        match sys.argv[1:]:
            case ["invite", name]:
                print(invite(db, name))
            case ["admin", email]:
                make_admin(db, email)
            case _:
                raise SystemExit(__doc__)
