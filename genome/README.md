<!-- Copyright (c) 2026 Athena Decision Systems SAS. MIT licence, see LICENSE. -->

# imogene-genome

The genotype of Imogene: a small typed Lisp whose expressions describe images, and the ways they vary and mate.
It works on expressions only and never draws. MIT licence.

```bash
python3 -m venv .venv && .venv/bin/pip install -e '.[test]' && .venv/bin/pytest
```

```python
from random import Random
from imogene_genome import Rules, breed, first, write

rng = Random(1)
brood = first(12, rng)
children = breed([brood[2].expression, brood[7].expression], 12, rng, Rules(keep=frozenset({"form"})))
print(write(children[0].expression), children[0].changes)
```

- `genes.json`: every gene once, with the types it takes and gives, its cost and its drawing code. The drawing library
  reads the same file.
- `language.py`: reading, writing, checking and measuring expressions.
- `motion.py`: how motion is inherited, beside the image and without changing it.
- `breeding.py`: chance, mutation and mating, after Karl Sims, « Artificial Evolution for Computer Graphics », 1991.
- `pond.py`: the parts of images that could live in others, which breeding then never cuts in two (`Rules.pond`).
- `living.py`: what the pond takes from bodies and minds, and how each becomes part of an image.

An image may say how it moves, in a last part: `(image (form …) (light …) (colour …) (motion (wander 0.66 0.37)))`.
What a rhythm, its pace and its reach mean is written in `genes.json`, under `motion`, so that any program that draws
these expressions can move them in the same way. `still` takes the motion away; `motion_of` says how any image moves, also
one where nothing is written.

A truth is a type of its own, with a degree from 0 to 1, and only a truth can lead an `if`. `repeat`, `echoes` and `escape` make a move
as many times as they say, never until something happens, so the cost of an expression is known before it is drawn. `start` means
something only inside such a move, and `it` only inside `with`.

The library lives inside the application's repository while both change together. It has no dependency on it, so it can
move to its own.
