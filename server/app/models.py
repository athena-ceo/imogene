# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""What is stored. Images are never stored, only their formulas: any of them can be drawn again."""

from datetime import date, datetime
from uuid import UUID, uuid4

from sqlalchemy import BigInteger, DateTime, ForeignKey, Identity, Index, LargeBinary, Text, UniqueConstraint, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class Base(DeclarativeBase):
    type_annotation_map = {datetime: DateTime(timezone=True), dict: JSONB, list: JSONB, str: Text}


def _id() -> Mapped[UUID]:
    return mapped_column(primary_key=True, default=uuid4)


def _now() -> Mapped[datetime]:
    return mapped_column(server_default=func.now())


class Person(Base):
    """Someone who breeds. A visitor has no e-mail address yet; opening an account keeps everything they made."""

    __tablename__ = "person"
    id: Mapped[UUID] = _id()
    email: Mapped[str | None] = mapped_column(unique=True)
    password: Mapped[str | None]
    name: Mapped[str] = mapped_column(default="")  # what they like to be called
    created: Mapped[datetime] = _now()
    admin: Mapped[bool] = mapped_column(default=False)  # may suspend and remove people, and sees nothing they made
    suspended: Mapped[datetime | None]  # shut out, with everything kept as it was
    stirred: Mapped[datetime | None]  # when something last dropped into their pond, or could have
    seen: Mapped[date] = mapped_column(server_default=func.current_date())  # the last day they came: a visitor is forgotten some time after
    followed: Mapped[datetime | None]  # when they said that the admin may see what they do, if they did


class Door(Base):
    """Whether anyone may open an account. There is one row."""

    __tablename__ = "door"
    id: Mapped[int] = mapped_column(primary_key=True)
    open: Mapped[bool]


class Tally(Base):
    """How many times something happened in a day, for everyone together. It names nobody, and says nothing of who they were."""

    __tablename__ = "tally"
    day: Mapped[date] = mapped_column(primary_key=True)
    what: Mapped[str] = mapped_column(primary_key=True)
    many: Mapped[int]


class Step(Base):
    """Something that a member did, some times in a row, who said that it may be seen. It says what, and never with what."""

    __tablename__ = "step"
    __table_args__ = (Index("step_person", "person_id", "id"),)
    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    person_id: Mapped[UUID] = mapped_column(ForeignKey("person.id", ondelete="CASCADE"))
    what: Mapped[str]
    many: Mapped[int]
    since: Mapped[datetime]
    until: Mapped[datetime]


class SignIn(Base):
    __tablename__ = "sign_in"
    token: Mapped[str] = mapped_column(primary_key=True)  # a digest: the cookie itself is not stored
    person_id: Mapped[UUID] = mapped_column(ForeignKey("person.id", ondelete="CASCADE"), index=True)
    created: Mapped[datetime] = _now()
    person: Mapped[Person] = relationship()


class NewPassword(Base):
    """A link to choose a new password, for a day. A person has one at most: the last."""

    __tablename__ = "new_password"
    code: Mapped[str] = mapped_column(primary_key=True)  # a digest: the link itself is not stored
    person_id: Mapped[UUID] = mapped_column(ForeignKey("person.id", ondelete="CASCADE"), unique=True)
    created: Mapped[datetime] = _now()
    person: Mapped[Person] = relationship()


class Photo(Base):
    """Private to its owner, always."""

    __tablename__ = "photo"
    id: Mapped[UUID] = _id()
    person_id: Mapped[UUID] = mapped_column(ForeignKey("person.id", ondelete="CASCADE"), index=True)
    width: Mapped[int]
    height: Mapped[int]
    created: Mapped[datetime] = _now()


class Snapshot(Base):
    """A picture in someone's album: a portrait of their creatures. It stays as it was taken, whatever becomes of them."""

    __tablename__ = "snapshot"
    id: Mapped[UUID] = _id()
    person_id: Mapped[UUID] = mapped_column(ForeignKey("person.id", ondelete="CASCADE"), index=True)
    name: Mapped[str]
    width: Mapped[int]
    height: Mapped[int]
    sitter_id: Mapped[UUID | None] = mapped_column(ForeignKey("creature.id", ondelete="SET NULL"), index=True)  # whom it is about; unknown of the oldest
    created: Mapped[datetime] = _now()


class Asking(Base):
    """What someone asked Claude and the formulas it wrote, or the creatures. It also counts what each person asks in a day, and its cost."""

    __tablename__ = "asking"
    id: Mapped[UUID] = _id()
    person_id: Mapped[UUID] = mapped_column(ForeignKey("person.id", ondelete="CASCADE"), index=True)
    kind: Mapped[str] = mapped_column(default="formulas")  # formulas, criteria: what someone looks for, eye: images to judge, name: one to name, creatures
    said: Mapped[str]
    formulas: Mapped[list]
    model: Mapped[str | None]  # none when no answer came
    tokens_in: Mapped[int | None]
    tokens_out: Mapped[int | None]
    created: Mapped[datetime] = _now()
    # creatures come one after the other, and are read as they come
    creature_id: Mapped[UUID | None] = mapped_column(ForeignKey("creature.id", ondelete="SET NULL", name="asking_creature_id_fkey"))  # the one to change
    ended: Mapped[datetime | None]
    trouble: Mapped[str | None]  # why nobody came
    lessons: Mapped[dict] = mapped_column(server_default="{}", default=dict)  # what those that have learned to walk, or never will, became: by their number


class Spent(Base):
    """What an answer from Claude cost. It names nobody, and so stays when the person who asked leaves."""

    __tablename__ = "spent"
    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    dollars: Mapped[float]
    created: Mapped[datetime] = _now()


class Evolution(Base):
    __tablename__ = "evolution"
    id: Mapped[UUID] = _id()
    person_id: Mapped[UUID] = mapped_column(ForeignKey("person.id", ondelete="CASCADE"), index=True)
    visibility: Mapped[str] = mapped_column(default="private")  # always private until public evolutions exist
    name: Mapped[str] = mapped_column(default="")
    origin: Mapped[str]  # chance, words, photo, kept, formula
    character: Mapped[str] = mapped_column(default="everything")
    photo_id: Mapped[UUID | None] = mapped_column(ForeignKey("photo.id", ondelete="SET NULL"))
    photo2_id: Mapped[UUID | None] = mapped_column(ForeignKey("photo.id", ondelete="SET NULL"))
    checks_off: Mapped[list] = mapped_column(default=list)
    look_for: Mapped[str] = mapped_column(default="")  # what the person looks for, as they wrote it
    criteria: Mapped[list] = mapped_column(default=list)  # and as it was understood
    photo_seen: Mapped[bool] = mapped_column(default=False)  # whether Claude may see images made from the person's photo
    moving: Mapped[bool] = mapped_column(default=False)  # whether its images move; how is in their formulas
    pond: Mapped[str] = mapped_column(default="none")  # how many of its images take something in from the pond: none, few, many
    created: Mapped[datetime] = _now()
    removed: Mapped[datetime | None]  # leaves the garden; its images stay, since kept images may descend from them


class Generation(Base):
    __tablename__ = "generation"
    __table_args__ = (UniqueConstraint("evolution_id", "place"),)
    id: Mapped[UUID] = _id()
    evolution_id: Mapped[UUID] = mapped_column(ForeignKey("evolution.id", ondelete="CASCADE"))
    parent_id: Mapped[UUID | None] = mapped_column(ForeignKey("generation.id", deferrable=True, initially="DEFERRED"))  # two children of one parent are a fork
    place: Mapped[int]  # order of breeding within the evolution
    seed: Mapped[int] = mapped_column(BigInteger)
    keep: Mapped[list] = mapped_column(default=list)
    boldness: Mapped[float]
    asking_id: Mapped[UUID | None] = mapped_column(ForeignKey("asking.id", ondelete="SET NULL"))  # the words it grew from
    created: Mapped[datetime] = _now()
    sorted: Mapped[datetime | None]  # when the browser had chosen what to show
    evolution: Mapped[Evolution] = relationship()
    individuals: Mapped[list["Individual"]] = relationship(order_by="Individual.place", back_populates="generation")


class Individual(Base):
    __tablename__ = "individual"
    __table_args__ = (UniqueConstraint("generation_id", "place"),)
    id: Mapped[UUID] = _id()
    generation_id: Mapped[UUID] = mapped_column(ForeignKey("generation.id", ondelete="CASCADE"))
    place: Mapped[int]
    formula: Mapped[str]
    version: Mapped[int]  # of the gene library
    changes: Mapped[list]
    taken: Mapped[list] = mapped_column(default=list)  # the body shapes and behaviours that it or its ancestors took from the pond, by name
    shown: Mapped[int | None]  # its place in the pool, or null when set aside
    fault: Mapped[str | None]
    generation: Mapped[Generation] = relationship(back_populates="individuals", lazy="selectin")
    parents: Mapped[list["Parentage"]] = relationship(
        foreign_keys="Parentage.child_id", order_by="Parentage.place", lazy="selectin"
    )


class Parentage(Base):
    """Descent, also from one evolution to another."""

    __tablename__ = "parentage"
    child_id: Mapped[UUID] = mapped_column(ForeignKey("individual.id", ondelete="CASCADE"), primary_key=True)
    place: Mapped[int] = mapped_column(primary_key=True)
    parent_id: Mapped[UUID] = mapped_column(ForeignKey("individual.id", deferrable=True, initially="DEFERRED"), index=True)


class Choice(Base):
    """Who picked what. What was shown beside it is the rest of its generation. Kept from the first day: votes and
    learned taste will both need it."""

    __tablename__ = "choice"
    id: Mapped[UUID] = _id()
    person_id: Mapped[UUID] = mapped_column(ForeignKey("person.id", ondelete="CASCADE"), index=True)
    individual_id: Mapped[UUID] = mapped_column(ForeignKey("individual.id", ondelete="CASCADE"), index=True)
    kind: Mapped[str]  # bred, kept, put back
    created: Mapped[datetime] = _now()


class Kept(Base):
    __tablename__ = "kept"
    __table_args__ = (UniqueConstraint("person_id", "individual_id"),)
    id: Mapped[UUID] = _id()
    person_id: Mapped[UUID] = mapped_column(ForeignKey("person.id", ondelete="CASCADE"))
    individual_id: Mapped[UUID] = mapped_column(ForeignKey("individual.id", deferrable=True, initially="DEFERRED"))
    name: Mapped[str] = mapped_column(default="")
    created: Mapped[datetime] = _now()
    individual: Mapped[Individual] = relationship()


class Symbiont(Base):
    """A part of someone's images, bodies or minds that waits in their pond for another life. One that is gone stays as a row:
    it does not come back by itself, and an evolution that is about to begin may have met it."""

    __tablename__ = "symbiont"
    id: Mapped[UUID] = _id()
    person_id: Mapped[UUID] = mapped_column(ForeignKey("person.id", ondelete="CASCADE"), index=True)
    formula: Mapped[str]
    sort: Mapped[str] = mapped_column(default="pattern")  # or shape, of a body, or behaviour, of a mind
    urge: Mapped[str] = mapped_column(default="")  # what a behaviour decides
    look: Mapped[str]  # an image of it alone
    image_id: Mapped[UUID | None] = mapped_column(ForeignKey("individual.id", ondelete="SET NULL"), index=True)  # where it was found
    creature_id: Mapped[UUID | None] = mapped_column(ForeignKey("creature.id", ondelete="SET NULL"), index=True)  # or in whom
    why: Mapped[str]  # popular, interesting, island: many who live there have it, hand: put in by the person
    images: Mapped[int]  # that had it then, or animals
    evolutions: Mapped[int]  # that these came from, or families
    created: Mapped[datetime] = _now()
    gone: Mapped[datetime | None]


class Island(Base):
    """The land someone chose for their island, once they reshaped it. Until then, their island is the one they came with."""

    __tablename__ = "island"
    person_id: Mapped[UUID] = mapped_column(ForeignKey("person.id", ondelete="CASCADE"), primary_key=True)
    seed: Mapped[int]  # everything on it that comes from chance does from this number
    relief: Mapped[bytes | None] = mapped_column(LargeBinary)  # heights read from an image, if it has the form of one
    made: Mapped[datetime] = _now()  # what is kept from then on may grow on it without being put there


class Worn(Base):
    """The image that someone chose for a place on their island: one they kept, or one of Imogene's own, by its name. The
    other places wear what Imogene proposes."""

    __tablename__ = "worn"
    person_id: Mapped[UUID] = mapped_column(ForeignKey("person.id", ondelete="CASCADE"), primary_key=True)
    place: Mapped[str] = mapped_column(primary_key=True)
    kept_id: Mapped[UUID | None] = mapped_column(ForeignKey("kept.id", ondelete="CASCADE"), index=True)
    own: Mapped[str | None]


class Bred(Base):
    """A kind of seaweed, coral, land plant or other that stays in one place, as someone bred it. The rest are as they were
    at first."""

    __tablename__ = "bred"
    person_id: Mapped[UUID] = mapped_column(ForeignKey("person.id", ondelete="CASCADE"), primary_key=True)
    kind: Mapped[str] = mapped_column(primary_key=True)
    births: Mapped[list] = mapped_column("seeds")  # from the first on: a seed each, with the mate of those that had one


class Creature(Base):
    """An animal of someone's menagerie. One that was let go stays while others descend from it, and so does one of those
    that everyone begins with, which would otherwise come back."""

    __tablename__ = "creature"
    __table_args__ = (UniqueConstraint("person_id", "founder"),)
    id: Mapped[UUID] = _id()
    person_id: Mapped[UUID] = mapped_column(ForeignKey("person.id", ondelete="CASCADE"), index=True)
    genes: Mapped[dict]  # its body and its movement, which the browser reads
    name: Mapped[str]
    founder: Mapped[str | None]  # which of those that everyone begins with, if it is one
    skin_id: Mapped[UUID | None] = mapped_column(ForeignKey("individual.id", deferrable=True, initially="DEFERRED"), index=True)
    own: Mapped[str | None]  # or one of Imogene's own images, by its name
    parent_id: Mapped[UUID | None] = mapped_column(ForeignKey("creature.id", deferrable=True, initially="DEFERRED"), index=True)
    other_id: Mapped[UUID | None] = mapped_column(ForeignKey("creature.id", deferrable=True, initially="DEFERRED"), index=True)
    kept: Mapped[datetime | None]  # null for one that others only descend from
    created: Mapped[datetime] = _now()
    skin: Mapped[Individual | None] = relationship()


class Life(Base):
    """The life on someone's island, from the first who came ashore. It goes when the island is reshaped."""

    __tablename__ = "life"
    person_id: Mapped[UUID] = mapped_column(ForeignKey("person.id", ondelete="CASCADE"), primary_key=True)
    seed: Mapped[int]
    country: Mapped[bytes] = mapped_column(LargeBinary)  # as the browser that began it read the island
    begun: Mapped[datetime] = _now()


class Landing(Base):
    """A creature that came ashore. All its descendants are of its line."""

    __tablename__ = "landing"
    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    person_id: Mapped[UUID] = mapped_column(ForeignKey("life.person_id", ondelete="CASCADE"), index=True)
    creature_id: Mapped[UUID] = mapped_column(ForeignKey("creature.id", deferrable=True, initially="DEFERRED"), index=True)
    line: Mapped[int]
    at: Mapped[int]
    x: Mapped[float]
    y: Mapped[float]
    many: Mapped[int]
    genes: Mapped[list]
    mind: Mapped[dict | None]  # the formulas of the urges for which it has its own
    skin_id: Mapped[UUID | None] = mapped_column(ForeignKey("individual.id", deferrable=True, initially="DEFERRED"))  # what it wore then
    own: Mapped[str | None]
    skin: Mapped[Individual | None] = relationship()


class Coat(Base):
    """The image that a kind of animal wears, bred from that of the kind it descends from. The browser chose it among several,
    for its pattern; another graphics card might have chosen otherwise, so it is remembered."""

    __tablename__ = "coat"
    person_id: Mapped[UUID] = mapped_column(ForeignKey("life.person_id", ondelete="CASCADE"), primary_key=True)
    kind: Mapped[int] = mapped_column(primary_key=True)
    line: Mapped[int]
    since: Mapped[int]  # the step when the kind appeared
    formula: Mapped[str]
    image_id: Mapped[UUID | None] = mapped_column(ForeignKey("individual.id", deferrable=True, initially="DEFERRED"))  # once one of them came home


class Homecoming(Base):
    """An image that came home from the island: which creature took its ancestor there, and in what. It stays when the island
    is reshaped."""

    __tablename__ = "homecoming"
    image_id: Mapped[UUID] = mapped_column(ForeignKey("individual.id", ondelete="CASCADE"), primary_key=True)
    person_id: Mapped[UUID] = mapped_column(ForeignKey("person.id", ondelete="CASCADE"), index=True)
    creature_id: Mapped[UUID] = mapped_column(ForeignKey("creature.id", deferrable=True, initially="DEFERRED"), index=True)
    skin_id: Mapped[UUID | None] = mapped_column(ForeignKey("individual.id", deferrable=True, initially="DEFERRED"))
    own: Mapped[str | None]
    generations: Mapped[int]
    hunts: Mapped[bool]
    created: Mapped[datetime] = _now()


class Chapter(Base):
    """What is remembered of some steps of a life: how many there were, and what is worth seeing again."""

    __tablename__ = "chapter"
    person_id: Mapped[UUID] = mapped_column(ForeignKey("life.person_id", ondelete="CASCADE"), primary_key=True)
    tick: Mapped[int] = mapped_column(primary_key=True)
    page: Mapped[dict]


class Moment(Base):
    """A whole moment of a life, from which any later one can be lived again. Fewer are kept of long ago."""

    __tablename__ = "moment"
    person_id: Mapped[UUID] = mapped_column(ForeignKey("life.person_id", ondelete="CASCADE"), primary_key=True)
    tick: Mapped[int] = mapped_column(primary_key=True)
    state: Mapped[bytes] = mapped_column(LargeBinary)


class Draft(Base):
    """A step of what someone writes in the playground. The latest is what it says now, readable or not."""

    __tablename__ = "draft"
    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    person_id: Mapped[UUID] = mapped_column(ForeignKey("person.id", ondelete="CASCADE"), index=True)
    text: Mapped[str]
    photo_id: Mapped[UUID | None] = mapped_column(ForeignKey("photo.id", ondelete="SET NULL"))
    photo2_id: Mapped[UUID | None] = mapped_column(ForeignKey("photo.id", ondelete="SET NULL"))
    image_id: Mapped[UUID | None] = mapped_column(ForeignKey("individual.id", ondelete="SET NULL"))  # what it came from
    created: Mapped[datetime] = _now()
