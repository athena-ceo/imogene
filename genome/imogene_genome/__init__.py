# Copyright (c) 2026 Athena Decision Systems SAS. MIT licence, see LICENSE.
"""Imogene's genotype: a typed Lisp of images, and how its expressions vary and mate."""

from .breeding import Birth, Change, Rules, breed, first, mate, mutate
from .catalogue import CHARACTERS, COLOURS, GENES, LIMITS, MOTION, RHYTHMS, VERSION
from .language import ExpressionError, Node, check, measure, parse, photos, read, still, tree, type_of, write
from .library import FAMILIES, SAMPLES, offers, shown
from .motion import Motion, animate, at_rest, motion_of

__all__ = [
    "CHARACTERS", "COLOURS", "GENES", "LIMITS", "MOTION", "RHYTHMS", "VERSION", "FAMILIES", "SAMPLES", "Birth", "Change",
    "ExpressionError", "Motion", "Node", "Rules", "animate", "at_rest", "breed", "check", "first", "mate", "measure", "motion_of", "mutate", "offers", "parse", "photos",
    "read", "shown", "still", "tree", "type_of", "write",
]
