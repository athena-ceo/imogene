// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// An island without the screen around it: tests drive it through this page, on this computer's graphics card.
import { nature } from './nature';
import { OWN } from './own';
import type { Role } from './places';
import type { Image } from './skins';
import { homeland } from './terrain';
import { type Hint, World } from './world';

const picked: Role[] = [];
const touched: string[] = [];
const hints: Hint[] = [];
const hills = nature(3, { shape: 'hills', climate: 'rose' });
const isle = { nature: hills, land: homeland(hills) };
const open = async (worn: Partial<Record<Role, Image>> = {}): Promise<World> =>
  World.open(document.body, { ...OWN, ...worn }, isle, { onPick: (role) => void picked.push(role), onPlant: (kind) => void touched.push(kind), onHint: (hint) => void hints.push(hint), onLost: () => undefined });
const bench = { open, picked, touched, hints, OWN };
export type Bench = typeof bench & { world: World };
Object.assign(window, { bench });
