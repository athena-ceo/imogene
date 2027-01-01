// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// What the server offers. Every refusal carries a code, which the screens turn into a sentence.
import type { Stage } from './journey/stages';
import { type Genes, planned } from './creatures/genes';
import type { Bent, Urge } from './ecosystem/mind';
import type { Motion } from './drawing/motion';
import type { Tree } from './drawing/plan';
import type { Criterion, Marks } from './drawing/wishes';
import type { Birth } from './rooted/patches';
import type { Seedling } from './world/terrain';

export type Picture = { formula: string; tree: Tree };
/** An image and how it moves, where images move. */
export type Living = Picture & { motion: Motion };
export type Individual = Living & { id: string; generation: string; evolution: string; parents: string[]; shown: number | null; fault: string | null };
export type Generation = { id: string; parent: string | null; place: number; sorted: boolean; images: Individual[] };
export type Stem = { id: string; parent: string | null; place: number; images: Picture[] };
export type Glimpse = { id: string; name: string; photos: Pair; stem: Stem[] };
/** The photo an evolution grows from and the second one, where there are any. */
export type Pair = [string | null, string | null];
export type Photo = { id: string; width: number; height: number };
export type Me = { email: string | null; name: string; admin: boolean; followed: boolean; words: boolean; door: Door; contact: string };
/** Whether anyone may open an account. */
export type Door = 'open' | 'closed';
/** What someone wanted that needs an account. */
export type Why = 'keep' | 'photo' | 'words' | 'creatures' | 'island' | 'garden';
export type Belongings = { evolutions: number; kept: number; photos: number; creatures: number; portraits: number };
export type Member = { id: string; name: string; email: string; joined: string; suspended: boolean; you: boolean; followed: boolean };
/** Whether anyone may open an account, and what Claude has cost everyone together over the last day, in dollars. */
export type People = { members: Member[]; open: boolean; spent: number; limit: number };
/** What a member does that only the browser knows of. */
export type Noted = 'opened' | `opened ${Stage | 'guide'}` | 'young' | 'shared';
/** What a member did: the words of `server/app/history.py`, but for opening a garden, which says what for. */
export type Deed = Noted | 'chance' | 'photo' | 'formula' | 'again' | 'words' | 'bred' | 'looked for' | 'kept' | 'brought' | 'pond' | 'described' | 'kept creature' | 'dressed' | 'shaped' | 'placed' | 'landed' | 'home' | 'portrait';
/** What was done at one sitting, in order, each thing so many times in a row. `many` is all of them. */
export type Visit = { since: string; until: string; did: { what: Deed | 'joined' | `joined ${Why}`; area: Stage | 'guide'; many: number }[]; many: number };
/** What one member does, since they said that it may be seen. The last visit comes first. */
export type History = { name: string; email: string; joined: string; followed: string; visits: Visit[] };
/** What people do, all together. `made` says how many members made something of each sort, and `size` is in bytes. */
export type Activity = {
  steps: Record<'opened' | 'grew' | 'bred' | 'asked' | 'joined', number>;
  back: number;
  days: { day: string; guests: number; members: number }[];
  reasons: { why: Why; asked: number; joined: number }[];
  members: number;
  made: Record<'images' | 'creatures' | 'photos' | 'words' | 'islands' | 'lives' | 'portraits', number>;
  guests: number;
  size: number;
  spent: number;
  limit: number;
};
export type Evolution = {
  id: string;
  name: string;
  photos: Pair;
  checks_off: string[];
  look_for: string;
  criteria: Criterion[];
  photo_seen: boolean;
  moving: boolean;
  stem: Stem[];
  generation: Generation;
};
export type Kept = Individual & { kept: string; name: string; photos: Pair; filter: boolean };
export type Family = { grows: boolean; photos: Pair; images: Individual[]; children: Individual[]; siblings: Individual[] };
/** What a text says, and where each part of it stands: the way to the part, as 0.0.1, and its first and last characters. */
export type Places = Record<string, [number, number]>;
export type Sample = Picture & { gene: string; path: string; places: Places };
export type Mistake = { mistake: string; message: string; about: Record<string, string | number>; at: [number, number] | null; nearest: string | null };
export type Draft = { text: string; photos: Pair; image: string | null; undo: boolean; reading: (Picture & { places: Places }) | null; mistake: Mistake | null };
/** What is written in the playground. A step is what undoing comes back to. */
export type Writing = { text: string; photos?: Pair; image?: string | null; step: boolean };
/** `mate` is a second image, crossed with the one that is kept. */
export type Beginning = { origin: 'chance' | 'words' | 'photo' | 'kept' | 'formula'; character?: string; photos?: string[]; asking?: string; image?: string; mate?: string; formula?: string; moving?: boolean; pond?: Share; symbionts?: string[] };
/** How many images of an evolution take something in from the pond. */
export type Share = 'none' | 'few' | 'many';
/** What lives in the pond: a pattern of images, a shape of bodies or a behaviour of minds. */
export type Sort = 'pattern' | 'shape' | 'behaviour';
/** One of them, what it draws in an image, and the latest images that have it. `why` says how it got into the pond, `urge` what a
 * behaviour decides, and `images` and `evolutions` how many had it then: animals and families, if it came from the island. */
export type Symbiont = { id: string; sort: Sort; urge: Urge | ''; formula: string; image: Living; why: 'popular' | 'interesting' | 'island' | 'hand'; images: number; evolutions: number; origin: string | null; creature: string | null; name: string; fresh: boolean; living: number; hosts: (Living & { id: string; name: string; photos: Pair })[] };
/** How many animals each symbiont lives in. The least used sink when the pond is full, and only the browser knows this. */
export type Hosted = Record<string, number>;
/** What could drop into the pond, and how many may. */
export type Stirring = { room: number; proposed: { formula: string; image: Living; popular: boolean }[] };
export type Shown = { shown: number[]; aside: Record<number, string> };
export type Part = 'form' | 'light' | 'colour' | 'motion';

export class Refusal extends Error {
  constructor(
    readonly code: string,
    readonly detail: Partial<Mistake> = {},
  ) {
    super(code);
  }
}

async function ask<T>(method: string, path: string, body?: unknown): Promise<T> {
  let answer: Response;
  try {
    answer = await fetch(`${import.meta.env.BASE_URL}api${path}`, {
      method,
      headers: body && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {},
      body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Refusal('unreachable');
  }
  if (answer.status === 204) return undefined as T;
  const json = await answer.json().catch(() => null);
  if (!answer.ok) throw new Refusal(json?.detail?.code ?? 'unexpected', json?.detail);
  return json;
}

const form = (parts: Record<string, string | Blob>): FormData => {
  const f = new FormData();
  for (const [name, part] of Object.entries(parts)) f.append(name, part);
  return f;
};

export const photoUrl = (id: string): string => `${import.meta.env.BASE_URL}api/photos/${id}`;

/** What a creature wears: an image the person grew, or one of Imogene's own, by its name. */
export type Dress = { image: string } | { own: string };
/** A creature that is kept, or that others descend from. */
export type Beast = { id: string; genes: Genes; name: string; founder?: string; skin: Dress; parents: string[]; kept: boolean };
export type Newborn = Omit<Beast, 'id'>;
export type Beasts = { creatures: Beast[]; images: Record<string, Picture & { name: string; photos: Pair }> };

/** What Claude wrote for a description so far. `creature` is the one they were changed from. A `lesson` is over, and has no genes for one that never walked. */
export type Answer = { said: string; creature?: string; creatures: { name: string; line: string; genes: Record<string, unknown>; skin?: Dress; lesson?: { genes?: Genes } }[]; images: Beasts['images']; writing: boolean; trouble?: string };

/** The latest of each thing someone has made, as far as they have come. `wears` is what the image a creature wears is called, if it is not a photo as it is. */
export type Journey = { image?: Latest; kept: number; creature?: Beast & { wears: string; photo: boolean }; shaped: boolean; alive: boolean; portrait?: string; portraits: number; changed?: Changed; home?: Latest; homes: number };
type Latest = Living & { id: string; evolution: string; photos: Pair };
/** The largest family of the island whose pattern has become another, which did not come home yet, and what it came ashore in. `home` is the last pattern that did, of `homes`. */
export type Changed = { line: number; name: string; founder?: string; skin: Dress; wears: string };

/** A portrait in the album. */
export type Snapshot = { id: string; name: string; width: number; height: number; sitter_id: string | null };
export const portraitUrl = (id: string): string => `${import.meta.env.BASE_URL}api/album/${id}`;

/** What a place of the island wears: a kept image, or one of Imogene's own, by its name. */
export type Wearing = { kept: string } | { own: string };

/** A creature that came ashore: `line` is the family it began. */
export type Ashore = { creature: string; line: number; at: number; x: number; y: number; many: number; genes: number[]; mind?: Bent | null };
/** What became of an image on the island before it came home. */
export type Stay = { generations: number; hunts: boolean };
/** What is remembered of the life on the person's island. `skin` is what a creature wore when it came ashore. */
export type Lives = { land?: { seed: number; country: Bytes }; landings: (Ashore & { skin: Dress })[]; chapters: { tick: number; page: object }[]; moments: number[]; last?: Whole; coats: { kind: number; line: number; image: Picture }[] };
/** What a kind of animal wears, from the step when it appeared. */
export type Coat = { kind: number; line: number; since: number; formula: string };
type Bytes = Uint8Array<ArrayBuffer>;
type Whole = { tick: number; state: Bytes };
type Sent<T> = { [K in keyof T]: T[K] extends Bytes ? string : T[K] };

/** Bytes go to the server as text, and come back so. */
const bytes = (text: string): Bytes => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
function text(all: Uint8Array): string {
  let s = '';
  for (let k = 0; k < all.length; k += 0x8000) s += String.fromCharCode(...all.subarray(k, k + 0x8000));
  return btoa(s);
}

export const api = {
  /** Has formulas written for some words: to begin, or to change some images. */
  imagine: (text: string, images: string[] = [], keep: Part[] = []) => ask<{ id: string }>('POST', '/words', { text, images, keep }),
  first: (b: Beginning, seed?: number) => ask<{ seed: number; source: Living | null; images: Living[]; symbionts: string[] }>('POST', '/first', { ...b, seed }),
  begin: (b: Beginning, seed: number, s: Shown) => ask<Evolution>('POST', '/evolutions', { ...b, seed, ...s }),
  evolution: (id: string, generation?: string | null) =>
    ask<Evolution>('GET', `/evolutions/${id}${generation ? `?generation=${generation}` : ''}`),
  breed: (generation: string, chosen: string[], keep: Part[], boldness: number, asking?: string) =>
    ask<Evolution>('POST', `/generations/${generation}/breed`, { chosen, keep, boldness, asking }),
  again: (generation: string) => ask<Evolution>('POST', `/generations/${generation}/again`),
  more: (generation: string) => ask<Generation>('POST', `/generations/${generation}/more`),
  show: (generation: string, s: Shown) => ask<Generation>('PUT', `/generations/${generation}/shown`, s),
  family: (image: string) => ask<Family>('GET', `/images/${image}/family`),
  putBack: (image: string) => ask<Generation>('POST', `/images/${image}/put-back`),
  /** Has what the person looks for read, and says how it is understood. */
  lookFor: (evolution: string, text: string) => ask<Pick<Evolution, 'look_for' | 'criteria'>>('PUT', `/evolutions/${evolution}/look-for`, { text }),
  marks: (generation: string, images: Record<number, string>) => ask<Marks>('POST', `/generations/${generation}/marks`, { images }),
  change: (evolution: string, c: Partial<Pick<Evolution, 'name' | 'checks_off' | 'criteria' | 'photo_seen' | 'moving'>>) => ask<void>('PATCH', `/evolutions/${evolution}`, c),
  genes: () => ask<{ name: string; genes: Sample[] }[]>('GET', '/playground/genes'),
  draft: () => ask<Draft>('GET', '/playground'),
  write: (w: Writing) => ask<Draft>('PUT', '/playground', w),
  undo: () => ask<Draft>('POST', '/playground/undo'),
  /** Goes on in the playground from an image. */
  take: (image: string) => ask<Draft>('POST', `/playground/images/${image}`),
  offers: (text: string, path: string, around: boolean) => ask<{ genes: (Picture & { gene: string })[]; alone: boolean }>('POST', '/playground/offers', { text, path, around }),
  /** Makes an image of what is written, to be named and kept. */
  plant: () => ask<{ image: string }>('POST', '/playground/keep'),
  pond: () => ask<Symbiont[]>('GET', '/pond'),
  stirring: () => ask<Stirring>('GET', '/pond/stirring'),
  /** Some of what was proposed drops in, or none. */
  drop: (formulas: string[], animals: Hosted) => ask<Symbiont[]>('POST', '/pond/stirring', { formulas, animals }),
  /** Puts a part of what is written into the pond. `image` is where it came from. */
  putIn: (text: string, path: string, image: string | null) => ask<{ symbiont: string }>('POST', '/pond', { text, path, image }),
  /** Puts the rule of a body or, with an urge, that of a mind into the pond. `creature` is the one that has it. */
  putInLiving: (formula: string, urge: Urge | '', creature: string | null) => ask<{ symbiont: string }>('POST', '/pond/living', { formula, urge, creature }),
  /** What many of the living carry on the island. What the pond had once does not get in again. */
  spread: (found: { formula: string; urge: Urge | ''; animals: number; families: number }[], animals: Hosted) => ask<void>('POST', '/pond/island', { found, animals }),
  /** What a symbiont was, the oldest first, then as it is. */
  line: (symbiont: string) => ask<Living[]>('GET', `/pond/${symbiont}/line`),
  takeOut: (symbiont: string) => ask<void>('DELETE', `/pond/${symbiont}`),
  /** An image as it would be with a symbiont in it: another each time. Then the same as an image of its own. */
  settle: (symbiont: string, image: string) => ask<Living & { seed: number }>('POST', `/pond/${symbiont}/settle`, { image }),
  settled: (symbiont: string, image: string, seed: number) => ask<{ image: string }>('POST', `/pond/${symbiont}/settled`, { image, seed }),
  garden: () => ask<Glimpse[]>('GET', '/evolutions'),
  kept: () => ask<Kept[]>('GET', '/kept'),
  keep: (image: string, name: string) => ask<Kept>('PUT', '/kept', { image, name }),
  letGo: (kept: string) => ask<void>('DELETE', `/kept/${kept}`),
  /** One of Imogene's own images becomes the person's, to do something with it. */
  makeMine: (formula: string) => ask<{ image: string }>('POST', '/images', { formula }),
  /** What an image evokes, to propose as its name. */
  evoke: (image: string, language: string, picture: string) => ask<{ name: string }>('POST', `/images/${image}/name`, { language, picture }),
  /** The person's island: its land, the image chosen for each place where one was, and the kept images that Imogene may place. */
  island: async (): Promise<{ land: Seedling; worn: Record<string, Wearing>; free: string[]; alive: boolean }> => {
    const { land, ...rest } = await ask<{ land: { seed: number; relief?: string }; worn: Record<string, Wearing>; free: string[]; alive: boolean }>('GET', '/island');
    return { land: { seed: land.seed, ...(land.relief && { relief: bytes(land.relief) }) }, ...rest };
  },
  /** What the person bred of what stays in one place: each birth in a line, by its kind. */
  rooted: () => ask<Record<string, Birth[]>>('GET', '/rooted'),
  growOn: (kind: string, births: readonly Birth[]) => ask<void>('PUT', `/rooted/${kind}`, { births }),
  /** Another land in place of the person's, which is gone. */
  reshape: ({ seed, relief }: Seedling) => ask<void>('PUT', '/island', { seed, ...(relief && { relief: text(relief) }) }),
  wear: (place: string, image: Wearing) => ask<void>('PUT', `/island/${place}`, image),
  asProposed: (place: string) => ask<void>('DELETE', `/island/${place}`),
  journey: () => ask<Journey>('GET', '/journey'),
  life: async (): Promise<Lives> => {
    const { land, last, ...rest } = await ask<Omit<Lives, 'land' | 'last'> & { land?: Sent<NonNullable<Lives['land']>>; last?: Sent<Whole> }>('GET', '/life');
    return { ...rest, ...(land && { land: { ...land, country: bytes(land.country) } }), ...(last && { last: { ...last, state: bytes(last.state) } }) };
  },
  landed: ({ land, ...c }: { known: number; land?: { seed: number; country: Bytes }; landings: Ashore[] }) => ask<void>('POST', '/life/landings', { ...c, ...(land && { land: { ...land, country: text(land.country) } }) }),
  lived: ({ last, ...l }: { known: number; chapters: Lives['chapters']; last: Whole; moments: number[] }) => ask<void>('POST', '/life/chapters', { ...l, last: { ...last, state: text(last.state) } }),
  /** Young of an image that an animal wears, the same ones for the same chance. */
  young: (formula: string, seed: number) => ask<Picture[]>('POST', '/life/coats', { formula, seed }),
  chosen: ({ kind, ...c }: Coat & { known: number }) => ask<void>('PUT', `/life/coats/${kind}`, c),
  /** What a kind wears becomes an image of the person's own. */
  brought: (kind: number) => ask<{ image: string }>('POST', `/life/coats/${kind}/image`),
  /** The same, once it has a name, by itself: it is kept. */
  home: (kind: number, name: string, stay: Stay) => ask<{ image: string }>('POST', `/life/coats/${kind}/home`, { name, ...stay }),
  /** Who took the ancestor of an image to the island, and what that was. */
  homecoming: (image: string) => ask<Stay & { creature: string; skin: Dress }>('GET', `/life/home/${image}`),
  moment: async (tick: number): Promise<Bytes> => bytes((await ask<Sent<Whole>>('GET', `/life/moments/${tick}`)).state),
  creatures: async (): Promise<Beasts> => {
    const all = await ask<Beasts>('GET', '/creatures');
    return { ...all, creatures: all.creatures.map((b) => ({ ...b, genes: planned(b.genes) })) }; // some are older than body plans
  },
  bear: (n: Newborn) => ask<Beast>('POST', '/creatures', n),
  /** Has creatures written for some words, or for a change to one of the person's, which Claude is shown. */
  describe: (text: string, creature?: { id: string; genes: Genes; skin: string }) => ask<{ id: string }>('POST', '/creatures/words', { text, creature }),
  described: (id: string) => ask<Answer>('GET', `/creatures/words/${id}`),
  /** One of them has learned to walk, or never will. */
  learned: (id: string, number: number, genes: Genes | null) => ask<void>('PUT', `/creatures/words/${id}/${number}/lesson`, { genes }),
  changeCreature: (id: string, c: Partial<Pick<Beast, 'name' | 'skin' | 'kept'>>) => ask<void>('PATCH', `/creatures/${id}`, c),
  addPhoto: (file: File) => ask<Photo>('POST', '/photos', form({ file })),
  album: () => ask<Snapshot[]>('GET', '/album'),
  /** `sitter` is the creature it is about. */
  hang: (file: Blob, name: string, sitter: string) => ask<Snapshot>('POST', '/album', form({ file, name, sitter })),
  takeDown: (id: string) => ask<void>('DELETE', `/album/${id}`),
  photos: () => ask<Photo[]>('GET', '/photos'),
  /** A photo as it is, among what is kept, to be worn. */
  keepPhoto: (id: string) => ask<Kept>('PUT', `/photos/${id}/kept`),
  removePhoto: (id: string) => ask<void>('DELETE', `/photos/${id}`),
  me: () => ask<Me>('GET', '/account'),
  openAccount: (name: string, email: string, password: string, trap: string, why: Why, followed: boolean) => ask<Me>('POST', '/account', { name, email, password, trap, why, followed }),
  /** Counts that someone wanted what needs an account, and not who. */
  asked: (why: Why) => ask<void>('POST', '/account/asked', { why }),
  rename: (name: string) => ask<Me>('PATCH', '/account', { name }),
  /** Lets the admin see what one does, or takes that back, which erases it. */
  follow: (followed: boolean) => ask<Me>('PATCH', '/account', { followed }),
  did: (what: Noted) => ask<void>('POST', '/account/step', { what }),
  signIn: (email: string, password: string) => ask<Me>('POST', '/account/sign-in', { email, password }),
  signOut: () => ask<void>('POST', '/account/sign-out'),
  /** Whose password a link is for, and the new one they choose. */
  whose: (code: string) => ask<{ email: string }>('POST', '/account/new-password/whose', { code }),
  choosePassword: (code: string, password: string) => ask<Me>('POST', '/account/new-password', { code, password }),
  belongings: () => ask<Belongings>('GET', '/account/leave'),
  leave: (password: string) => ask<void>('POST', '/account/leave', { password }),
  people: () => ask<People>('GET', '/people'),
  turnDoor: (open: boolean) => ask<void>('PATCH', '/people/door', { open }),
  activity: (days: number | null) => ask<Activity>('GET', `/people/activity${days ? `?days=${days}` : ''}`),
  history: (person: string) => ask<History>('GET', `/people/${person}/history`),
  newPassword: (person: string) => ask<{ code: string }>('POST', `/people/${person}/new-password`),
  suspend: (person: string, suspended: boolean) => ask<void>('PATCH', `/people/${person}`, { suspended }),
  removePerson: (person: string) => ask<void>('DELETE', `/people/${person}`),
};
