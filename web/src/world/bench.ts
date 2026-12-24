// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// An island without the screen around it: tests drive it through this page, on this computer's graphics card.
import type { Role } from './places';
import type { Image } from './skins';
import { WILD } from './wild';
import { type Hint, World } from './world';

const picked: Role[] = [];
const hints: Hint[] = [];
const open = async (worn: Partial<Record<Role, Image>> = {}): Promise<World> =>
  World.open(document.body, { ...WILD, ...worn }, { onPick: (role) => void picked.push(role), onHint: (hint) => void hints.push(hint), onLost: () => undefined });
const bench = { open, picked, hints, WILD };
export type Bench = typeof bench & { world: World };
Object.assign(window, { bench });
