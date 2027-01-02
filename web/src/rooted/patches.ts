// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// What stays in one place, by where it grows: how a line begins there, and how it goes on. No kind is in two places.
import { FLORA, type Kind as FloraKind } from '../flora/first';
import { child as seedling, cross, type Plant } from '../flora/genome';
import { type Kind as SeaKind, ROOTED } from './first';
import { child, type Rooted } from './genome';

export type Grown = Rooted | Plant;
export type Kind = SeaKind | FloraKind;
/** The other parent as it was that day, since its own line goes on. */
export type Mate = { kind: string } & Plant;
/** What made one of the one before it: a seed, and a mate if there was one. */
export type Birth = number | { seed: number; mate: Mate };
export type Patch<K extends Grown = Grown> = {
  /** What the menu of its kinds offers. */
  sort: 'rooted' | 'plant';
  /** How many can be chosen to breed from at once. */
  most: number;
  first: Readonly<Record<string, K>>;
  born(k: K, birth: Birth): K;
};
export type PatchName = 'seabed' | 'meadow';

const seabed: Patch<Rooted> = { sort: 'rooted', most: 1, first: ROOTED, born: (k, birth) => (typeof birth === 'number' ? child(k, birth) : k) }; // they grow in ways too different to be crossed
const meadow: Patch<Plant> = { sort: 'plant', most: 4, first: FLORA, born: (k, birth) => (typeof birth === 'number' ? seedling(k, birth) : cross(k, birth.mate, birth.seed)) };
export const PATCHES: Record<PatchName, Patch> = { seabed, meadow };
export const kindsOf = (where: PatchName): Kind[] => Object.keys(PATCHES[where].first) as Kind[];
export const patchOf = (kind: string | null | undefined): PatchName | null => (kind ? ((Object.keys(PATCHES) as PatchName[]).find((p) => Object.hasOwn(PATCHES[p].first, kind)) ?? null) : null);

/** What came of a first one: each of these was chosen among the young of the one before. */
export const descended = ({ first, born }: Patch, kind: string, births: readonly Birth[]): Grown => births.reduce<Grown>((k, b) => born(k, b), first[kind]!);
/** What tells one from every other, its ancestors included. */
export const lineage = (kind: string, births: readonly Birth[]): string => [kind, ...births.map((b) => (typeof b === 'number' ? b : `${b.mate.kind}.${b.mate.seed}.${b.seed}`))].join(' ');
/** All that someone bred in a place, and not what is there as it was at first. */
export const bredIn = (where: PatchName, lines: Readonly<Record<string, readonly Birth[]>>): { name: string; genes: Grown }[] =>
  kindsOf(where).flatMap((k) => (lines[k]?.length ? [{ name: lineage(k, lines[k]), genes: descended(PATCHES[where], k, lines[k]) }] : []));
/** The kinds it was crossed with, the latest last. */
export const mates = (births: readonly Birth[]): string[] => births.flatMap((b) => (typeof b === 'number' ? [] : [b.mate.kind]));
