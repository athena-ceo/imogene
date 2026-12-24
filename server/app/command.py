# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""What is done from the server's own computer, by ./imogene.sh:
python -m app.command invite "Ana" prints the code of a new invitation; admin ana@example.com makes an admin;
password ana@example.com prints the code of a link to choose a new password."""

import sys

from sqlalchemy import select
from sqlalchemy.orm import Session

from .account import invite, new_password_link
from .db import engine
from .models import Person


def account_of(db: Session, email: str) -> Person:
    person = db.scalar(select(Person).where(Person.email == email.strip().lower()))
    if person is None:
        raise SystemExit(f"No account has the address {email}: open one first")
    return person


def make_admin(db: Session, email: str) -> None:
    account_of(db, email).admin = True
    db.commit()


if __name__ == "__main__":
    with Session(engine) as db:
        match sys.argv[1:]:
            case ["invite", name]:
                print(invite(db, name))
            case ["admin", email]:
                make_admin(db, email)
            case ["password", email]:
                print(new_password_link(db, account_of(db, email)))
            case _:
                raise SystemExit(__doc__)
