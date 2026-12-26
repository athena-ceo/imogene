// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The images that grow wild on an island, before its owner's do: forms known to look well where they are, each drawn afresh by
// chance, in the colours of its climate.
import { GENES } from '../drawing/catalogue';
import { isCall, type Tree } from '../drawing/plan';
import { written } from '../formula';
import type { Climate, Three } from './climates';
import forms from './forms.json';
import { chance } from './land';
import type { Nature } from './nature';
import { BREATHING } from './own';
import { type Role, ROLES } from './places';
import type { Image } from './skins';

type Kind = keyof typeof forms;
const WILD: Record<Role, readonly [form: Kind, colours: keyof Climate['colours']]> = {
  sky: ['sky', 'sky'], sea: ['sea', 'sea'], sand: ['ground', 'sand'], moss: ['ground', 'moss'], cliff: ['rock', 'cliff'], shell: ['fine', 'gem'],
  canopy: ['maze', 'crown'], cap: ['maze', 'cap'], underside: ['maze', 'grass'], stem: ['maze', 'wood'], coral: ['maze', 'coral'], branch: ['maze', 'gem'],
  whelk: ['maze', 'soft'], cushion: ['maze', 'heart'], petal: ['fine', 'petal'], head: ['fine', 'heart'], blade: ['fine', 'grass'],
};
const rgb = (hex: string): Tree => ({ rgb: [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number] });

/** The same form with other seeds, wearing three colours in place of red, lime and blue. */
function afresh(tree: Tree, colours: Three, random: () => number): Tree {
  if (typeof tree === 'number') return tree;
  if (!isCall(tree)) return rgb(colours[tree.rgb.indexOf(1)]!);
  const takes = GENES[tree[0]]?.takes ?? [];
  return [tree[0], ...(tree.slice(1) as Tree[]).map((a, i) => {
    const slot = takes[i];
    return typeof slot === 'object' && 'seed' in slot && slot.seed ? 1 + Math.floor(random() * 999) : afresh(a, colours, random);
  })];
}

export function wilds({ seed, climate }: Nature): Record<Role, Image> {
  const random = chance(seed ^ 0x7a11);
  const drawn = (role: Role): Image => {
    const [kind, colours] = WILD[role];
    const some = forms[kind] as unknown as Tree[];
    const tree = afresh(some[Math.floor(random() * some.length)]!, climate.colours[colours], random);
    return { formula: written(tree), tree, motion: BREATHING, photos: [] };
  };
  return Object.fromEntries(ROLES.map((role) => [role, drawn(role)])) as Record<Role, Image>;
}
