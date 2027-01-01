// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The creatures someone has, and everything these can wear, as the screens need them.
import { type Beast, type Dress, type Photo, api } from '../api';
import { type Tone, propose, tone } from '../naming';
import { pixels } from '../studio';
import { LANGUAGES, type Words } from '../words';
import { type Each, type Wearable, dress, gather as grown, grownWild } from '../world/garden';
import type { Seedling } from '../world/terrain';
import { call, callings } from './calling';
import { type Creature, type Genes, atSea, genesOf, same } from './genes';
import { type Cloth, cloth } from './garden';
import Hand from './hand.worker?worker';
import { family, line } from './family';
import { Nursery } from './nursery';
import { SKINS } from './wardrobe';

/** A creature on the screen. Its key is its name in the address. `beast` is what the server knows of it, if it does. */
export type Kind = { key: string; name: string; /** What makes it different from the others that were written with it. */ line?: string; /** What it took in from the warm pond. */ took?: string; genes: Genes; skin: Cloth; first: Cloth; beast?: Beast; founder?: string; parents: string[] };
/** Where creatures live. Those of one cannot come to the other, nor have young with them. */
export type Element = 'land' | 'sea';
export const elementOf = (k: Pick<Kind, 'genes'>): Element => (atSea(k.genes) ? 'sea' : 'land');
export type Founder = { name: string; creature: Creature };
/** Everything to wear: Imogene's own, the garden's, then what creatures still wear though it left the garden. */
export type Wardrobe = { all: Cloth[]; offered: number };
/** The person's island, and what its places wear. */
export type Beach = { land: Seedling; worn: Each<Pick<Wearable, 'worn'>> };
/** `beach` is what it takes to make the beach they live on. */
export type Home = { beasts: Beast[]; founders: Founder[]; wardrobe: Wardrobe; photos: Photo[]; beach: Beach };

let hands: Nursery | undefined;
export const nursery = (): Nursery => (hands ??= new Nursery(() => new Hand()));
export const keyOf = (b: Beast): string => b.founder ?? b.id;
/** What a creature is called: the first ones have a name in each language, until they are given another. */
export function nameOf({ name, founder }: { name: string; founder?: string }, t: Words): string {
  if (!founder) return name;
  const given = Object.values(LANGUAGES).every((l) => l.menagerie.names[founder] !== name) && name !== founder;
  return given ? name : (t.menagerie.names[founder] ?? founder);
}
/** Nobody but this page knows of it yet. */
export const isPending = (k: Pick<Kind, 'beast' | 'founder'>): boolean => !k.beast && !k.founder;
export const dressOf = (c: Cloth): Dress => (SKINS.some((s) => s.id === c.id) ? { own: c.id } : { image: c.id });
export const wornBy = ({ all }: Wardrobe, skin: Dress): Cloth => all.find((c) => c.id === ('own' in skin ? skin.own : skin.image)) ?? all[0]!;
export const whole = (k: Pick<Kind, 'genes' | 'skin'>, { all }: Wardrobe): Creature => ({ ...k.genes, skin: all.indexOf(k.skin) });

export async function gather(): Promise<Home> {
  const [{ creatures, images }, kept, founders] = await Promise.all([api.creatures(), api.kept(), import('../creatures/founders.json')]);
  const island = await grown(kept);
  const own = SKINS.map((s) => ({ ...s, urls: [] }));
  const garden = await Promise.all(kept.map((k) => cloth(k.id, k)));
  const gone = Object.entries(images).filter(([id]) => !kept.some((k) => k.id === id));
  const others = await Promise.all(gone.map(([id, image]) => cloth(id, image)));
  return {
    beasts: creatures,
    photos: island.photos,
    beach: { land: island.land, worn: dress(island, island.land, grownWild(island, island.land)) },
    founders: founders.default as unknown as Founder[],
    wardrobe: { all: [...own, ...garden, ...others], offered: own.length + garden.length },
  };
}

/** The same creatures after some were kept or let go elsewhere, and what they wear. What there was to wear stays where it was. */
export async function beastsAgain(home: Home): Promise<Home> {
  const { creatures, images } = await api.creatures();
  const { all, offered } = home.wardrobe;
  const more = await Promise.all(Object.entries(images).filter(([id]) => !all.some((c) => c.id === id)).map(([id, image]) => cloth(id, image)));
  return { ...home, beasts: creatures, wardrobe: { all: [...all, ...more], offered } };
}

/** Everyone the person has: those that everyone begins with, then those they kept. Those let go only if `also`. */
export function everyone({ beasts, founders, wardrobe }: Home, t: Words, also = false): Kind[] {
  const known = (beast: Beast): Kind => {
    const skin = wornBy(wardrobe, beast.skin);
    return { key: keyOf(beast), name: beast.name, genes: beast.genes, skin, first: skin, beast, parents: beast.parents };
  };
  const first = founders.map(({ name, creature }): Kind => {
    const beast = beasts.find((b) => b.founder === name);
    const skin = wardrobe.all[creature.skin]!;
    return { key: name, skin, parents: [], ...(beast && known(beast)), genes: genesOf(creature), name: nameOf(beast ?? { name, founder: name }, t), founder: name, first: skin };
  });
  return [...first, ...beasts.filter((b) => !b.founder).map(known)].filter((k) => also || !k.beast || k.beast.kept);
}

/** What an image is called: Imogene's own have a name in each language. */
export const called = (c: Cloth, t: Words): string => t.menagerie.skins[c.id] ?? (c.photo ? t.yourPhoto : c.name || t.untitled);

const tones = new Map<string, Promise<Tone>>(); // of each image worn, by what it is drawn from
function toneOf({ formula, tree, urls }: Cloth): Promise<Tone> {
  const id = [formula, ...urls].join(' ');
  let found = tones.get(id);
  if (!found) {
    found = pixels(tree, urls).then(tone);
    found.catch(() => tones.delete(id));
    tones.set(id, found);
  }
  return found;
}

/** A name for an image that nothing else the person keeps has. `id` tells it from others like it. */
export const nameFor = async (c: Cloth, id: string, t: Words): Promise<string> => propose(t.naming, c.tree, await toneOf(c), id, (await api.kept()).map((k) => k.name));

type Nameless = Pick<Kind, 'genes' | 'skin'> & { seed: number };
const takenBy = (beasts: readonly Beast[], t: Words, but: readonly Pick<Kind, 'genes'>[]): string[] => [...Object.values(t.menagerie.names), ...beasts.filter((b) => !b.founder && !but.some((k) => same(b.genes, k.genes))).map((b) => b.name)];
/** Names for some who are born together, that nobody else has. */
export const callThem = async (young: readonly Nameless[], beasts: readonly Beast[], t: Words): Promise<string[]> =>
  call(t, await Promise.all(young.map(async (k) => ({ ...k, tone: await toneOf(k.skin) }))), takenBy(beasts, t, young));
/** Every name that suits one, but those that others have. */
export const callIt = async (k: Nameless, beasts: readonly Beast[], t: Words, others: readonly string[] = []): Promise<string[]> =>
  callings(t, { ...k, tone: await toneOf(k.skin) }, [...takenBy(beasts, t, [k]), ...others]).map((c) => c.name);

/** Have the server know of a creature, or of something else about it. */
export async function remember(k: Kind, more: Partial<Pick<Beast, 'name' | 'skin' | 'kept'>>, kept = true): Promise<Beast> {
  if (!k.beast) return api.bear({ genes: k.genes, name: k.name, founder: k.founder, skin: dressOf(k.skin), parents: k.parents, kept, ...more });
  if (Object.keys(more).length) await api.changeCreature(k.beast.id, more);
  return { ...k.beast, ...more };
}

/** Those related to a creature by descent, their parents given by key: the ones that are kept, and their ancestors. */
export function relatives(key: string, home: Home, t: Words): Kind[] {
  const all = everyone(home, t, true);
  const keys = new Map(all.flatMap((k) => (k.beast ? [[k.beast.id, k.key] as const] : [])));
  const tied = all.map((k) => ({ ...k, parents: k.parents.flatMap((p) => keys.get(p) ?? []) }));
  const wanted = new Set(tied.filter((k) => k.key === key || !k.beast || k.beast.kept).flatMap((k) => [...line(k.key, tied)]));
  return family(key, tied.filter((k) => wanted.has(k.key)));
}
