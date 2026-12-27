// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// A name for a creature: what one notices in its body, in the colour of its skin.
import { type Tone, named, together } from '../naming';
import type { Words } from '../words';
import { type Genes, type Limb, type Part } from './genes';
import { grow } from './growth';

/** What one may notice, the most striking first. Everyone has the last. */
export const LOOKS = ['snake', 'spiral', 'dome', 'sail', 'tusks', 'nose', 'antlers', 'spines', 'heads', 'cyclops', 'eyes', 'legs', 'neck', 'stalks', 'ears', 'tail', 'hopper', 'biped', 'stilts', 'teeth', 'grin', 'round', 'slim', 'rings', 'any'] as const;
export type Look = (typeof LOOKS)[number];
/** Two words for each, so that creatures alike do not have the same name. */
export type Calling = Record<Look, [string, string]>;

type Grown = { limb: Limb; p: Part; depth: number };
const limbs = (p: Part, depth = 0): Grown[] => p.limbs.flatMap((limb) => [{ limb, p: limb.part, depth }, ...limbs(limb.part, depth + 1)]);

/** What can be noticed in a body. */
export function looks(genes: Genes): Look[] {
  const { trunk, mouth } = genes;
  const body = grow({ ...genes, skin: 0 });
  const all = limbs(trunk);
  const some = (is: (g: Grown) => boolean): boolean => all.some(is);
  const [hard, soft] = [all.filter((g) => g.p.hard), all.filter((g) => !g.p.hard && !g.p.eye)];
  const eyes = body.eyes.length;
  const feet = body.feet.length;
  const seen: Record<Look, boolean> = {
    snake: body.scales,
    spiral: hard.some(({ p }) => Math.abs(p.curl) > 5),
    dome: hard.some(({ p, depth }) => depth === 0 && p.radius > 0.35 && Math.abs(p.curl) <= 5),
    sail: hard.some(({ limb, depth }) => depth === 0 && limb.around === 1 && limb.rows > 2),
    tusks: hard.some(({ limb, p, depth }) => depth > 0 && limb.out < 0 && p.length > 0.4),
    nose: soft.some(({ limb, p, depth }) => depth > 0 && limb.around === 1 && limb.from > 0.8 && limb.out > 0 && p.length > 0.8),
    antlers: hard.some(({ limb, p, depth }) => depth > 0 && limb.out >= 0 && p.length > 0.4),
    spines: hard.some(({ limb, depth }) => depth === 0 && limb.around > 1),
    heads: all.filter(({ limb, p, depth }) => depth === 0 && limb.around === 1 && limbs(p).some((g) => g.p.eye)).length > 1,
    cyclops: eyes === 1,
    eyes: eyes > 2,
    legs: feet > 8,
    neck: soft.some(({ limb, p, depth }) => depth === 0 && limb.around === 1 && limb.from < 0.2 && p.length > 1.7),
    stalks: some(({ p }) => p.eye && p.length > 0.3),
    ears: hard.some(({ limb, p, depth }) => depth > 0 && limb.out >= 0 && p.length <= 0.4),
    tail: soft.some(({ limb, p, depth }) => depth === 0 && limb.around === 1 && limb.from > 0.85 && p.length > 1.2),
    hopper: soft.some(({ limb, p, depth }) => depth === 0 && limb.around === 2 && limb.from > 0.75 && p.length > 1.6 * trunk.length),
    biped: feet === 2,
    stilts: feet > 0 && soft.some(({ limb, p, depth }) => depth === 0 && limb.around === 2 && p.length > 1.2 && p.length > trunk.length),
    teeth: mouth.bite > 0.6 && mouth.wide > 0.4,
    grin: mouth.bite <= 0.6 && mouth.wide > 0.55,
    round: trunk.length < trunk.radius * 3.4,
    slim: trunk.length > trunk.radius * 9,
    rings: trunk.ribs > 5 && trunk.ribbing > 0.05,
    any: true,
  };
  return LOOKS.filter((l) => seen[l]);
}

type Someone = { genes: Genes; tone: Tone; seed: number };

/** Every name that suits someone and that nobody has, the best first. What `others` were called after comes last. */
export function callings({ calling, naming }: Words, { genes, tone, seed }: Someone, taken: readonly string[], others: ReadonlySet<Look> = new Set()): { name: string; look: Look }[] {
  const seen = looks(genes);
  const order = [...seen.filter((l) => l !== 'any' && !others.has(l)), ...seen.filter((l) => l === 'any' || others.has(l))];
  const all = order.flatMap((look) => together(naming, calling[look], tone, seed).map((name) => ({ name, look })));
  return named(all, (c) => c.name, taken, (c, name) => ({ ...c, name }));
}

/** A name for each of some who are born together, after something the others do not have if there is such a thing. */
export function call(t: Words, young: readonly Someone[], taken: readonly string[]): string[] {
  const names: string[] = [];
  const others = new Set<Look>();
  for (const one of young) {
    const [{ name, look }] = callings(t, one, [...taken, ...names], others) as [{ name: string; look: Look }];
    names.push(name);
    others.add(look);
  }
  return names;
}
