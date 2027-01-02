// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The address says where the person is, and nothing else remembers it.
import { useSyncExternalStore } from 'react';

/** As many as can be chosen to breed at once: two for each of the six young. */
export const MOST_PARENTS = 12;
/** Young are born again the same from their parents, their seed and what they take from the pond, so an address is enough to find
 * them. `takes` are symbionts, each for one of them. */
export type Brood = { of: string[]; seed: number; takes?: string[] };
/** Those that Claude wrote for a description, by what the server calls the request. */
export type Described = { words: string };
/** What a land is tried from: chance, by its seed, an image, or nothing yet. */
export type Shaping = { seed: number } | { from: string } | 'nothing';
/** What a creature that comes ashore eats. */
export type Settling = 'grazes' | 'hunts';
/** The young of a pattern and of another image, or of itself alone: those of a seed, or of an evolution that began with them. */
export type Young = { mate: string | null } & ({ seed: number } | { evolution: string; generation: string });
export type Place =
  | { screen: 'home' }
  | { screen: 'start'; from?: 'photo' | 'words' } // what it grows from, where that is asked
  | { screen: 'pool'; evolution: string; generation: string | null; image: string | null; aside?: boolean; large?: boolean; tree?: boolean } // the image that is looked at, and whether it is alone or in its family tree
  | { screen: 'garden'; kept: boolean }
  | { screen: 'island'; ashore: boolean; image: string | null; place: string | null; reshape: Shaping | null } // the image or the place that is open, or the land that is tried
  | { screen: 'menagerie'; creature: string | null; young: Brood | Described | null; wear?: string; rooted?: string; litter?: number; mates?: string[]; walk?: true } // the creature that is open, among all or among new ones, or the image that one of them is to wear, or what stays in one place, or its young by their seed, and by what it is crossed with: kinds, or its own brothers and sisters by theirs. `walk`: seen where it lives, and not by its portrait
  // what lives on the island, and the creature that is about to, or that lands at once if it is said how it lives, or the family that is open
  | { screen: 'life'; creature: string | null; lands?: Settling; family?: number }
  | { screen: 'return'; image: string; young?: Young } // a pattern that came home from the island, and its young
  | { screen: 'descent'; creature: string } // where a creature comes from
  | { screen: 'portrait'; creature: string; alone: string | null } // of a creature's family, or of one of them alone
  | { screen: 'album'; portrait: string | null } // the one that is open
  | { screen: 'keep'; image: string }
  | { screen: 'genes'; gene: string | null }
  | { screen: 'pond'; symbiont: string | null } // the one that is open
  | { screen: 'playground' }
  | { screen: 'people'; activity?: true; of?: string } // who they are, or what they all do, or one of them
  | { screen: 'about' }
  | { screen: 'guide'; at?: string } // the part it opens at
  | { screen: 'ideas'; at?: string }
  | { screen: 'data' }
  | { screen: 'password'; code: string };

const BASE = import.meta.env.BASE_URL;

function shaping(query: URLSearchParams): Shaping {
  const [from, seed] = [query.get('from'), Number(query.get('seed') ?? NaN)];
  return from ? { from } : Number.isSafeInteger(seed) && seed >= 0 ? { seed } : 'nothing';
}

function living(query: URLSearchParams): Place {
  const [creature, lands, family] = [query.get('creature'), query.get('lands'), Number(query.get('family'))];
  return { screen: 'life', creature, ...(creature && (lands === 'grazes' || lands === 'hunts') && { lands }), ...(Number.isSafeInteger(family) && family > 0 && { family }) };
}
function youngOf(query: URLSearchParams): { young?: Young } {
  const [evolution, generation, seed] = [query.get('evolution'), query.get('generation'), Number(query.get('seed') ?? NaN)];
  const mate = query.get('mate');
  if (evolution && generation) return { young: { mate, evolution, generation } };
  return Number.isSafeInteger(seed) && seed >= 0 ? { young: { mate, seed } } : {};
}

export function read(path: string, search = ''): Place {
  const [kind, id, more] = path.slice(BASE.length).split('/');
  const query = new URLSearchParams(search);
  if (!kind && query.get('password')) return { screen: 'password', code: query.get('password')! };
  if (kind === 'your-data') return { screen: 'data' };
  if (kind === 'new') return { screen: 'start', ...((query.get('from') === 'photo' || query.get('from') === 'words') && { from: query.get('from') as 'photo' | 'words' }) };
  if (kind === 'evolution' && id)
    return { screen: 'pool', evolution: id, generation: query.get('generation'), image: query.get('image'), ...(query.has('aside') && { aside: true }), ...(query.has('large') && { large: true }), ...(query.has('tree') && { tree: true }) };
  if (kind === 'garden' && id === 'island' && more === 'life') return living(query);
  if (kind === 'garden' && id === 'return' && more) return { screen: 'return', image: more, ...youngOf(query) };
  if (kind === 'garden' && id === 'island') return { screen: 'island', ashore: more === 'ashore', image: query.get('image'), place: query.get('place'), reshape: more === 'reshape' ? shaping(query) : null };
  if (kind === 'garden' && id === 'descent' && query.get('creature')) return { screen: 'descent', creature: query.get('creature')! };
  if (kind === 'garden' && id === 'portrait' && query.get('creature')) return { screen: 'portrait', creature: query.get('creature')!, alone: query.get('alone') };
  if (kind === 'garden' && id === 'album') return { screen: 'album', portrait: query.get('portrait') };
  if (kind === 'garden' && id === 'menagerie') {
    const [of, seed, takes] = [query.get('young'), Number(query.get('seed')), query.get('takes')?.split(',').slice(0, 6)];
    const [wear, words, rooted, litter] = [query.get('wear'), query.get('words'), query.get('rooted'), Number(query.get('litter') ?? NaN)];
    const mates = query.get('mate')?.split(',');
    const walk = query.has('walk') && { walk: true as const };
    if (rooted) return { screen: 'menagerie', creature: query.get('creature'), young: null, rooted, ...walk, ...(Number.isSafeInteger(litter) && litter >= 0 && { litter, ...(mates && { mates }) }) };
    return { screen: 'menagerie', ...walk, ...(wear && { wear }), creature: query.get('creature'), young: words ? { words } : of && Number.isSafeInteger(seed) ? { of: of.split(',').slice(0, MOST_PARENTS), seed, ...(takes && { takes }) } : null };
  }
  if (kind === 'garden') return { screen: 'garden', kept: id === 'kept' };
  if (kind === 'genes') return { screen: 'genes', gene: id ? decodeURIComponent(id) : null };
  if (kind === 'pond') return { screen: 'pond', symbiont: query.get('symbiont') };
  if (kind === 'people') return { screen: 'people', ...(id === 'activity' ? { activity: true } : id && { of: id }) };
  if (kind === 'playground' || kind === 'about' || kind === 'guide' || kind === 'ideas') return { screen: kind };
  if (kind === 'keep' && id) return { screen: 'keep', image: id };
  return { screen: 'home' };
}

export function write(p: Place): string {
  if (p.screen === 'home') return BASE;
  if (p.screen === 'start') return `${BASE}new${p.from ? `?from=${p.from}` : ''}`;
  if (p.screen === 'password') return `${BASE}?password=${p.code}`;
  if (p.screen === 'data') return `${BASE}your-data`;
  if (p.screen === 'genes') return `${BASE}genes${p.gene ? `/${encodeURIComponent(p.gene)}` : ''}`;
  if (p.screen === 'pond') return `${BASE}pond${p.symbiont ? `?${new URLSearchParams({ symbiont: p.symbiont })}` : ''}`;
  if (p.screen === 'guide' || p.screen === 'ideas') return `${BASE}${p.screen}${p.at ? `#${p.at}` : ''}`;
  if (p.screen === 'people') return `${BASE}people${p.activity ? '/activity' : p.of ? `/${p.of}` : ''}`;
  if (p.screen === 'playground' || p.screen === 'about') return `${BASE}${p.screen}`;
  if (p.screen === 'keep') return `${BASE}keep/${p.image}`;
  if (p.screen === 'garden') return `${BASE}garden${p.kept ? '/kept' : ''}`;
  const query = new URLSearchParams();
  if (p.screen === 'island') {
    if (p.image) query.set('image', p.image);
    if (p.place) query.set('place', p.place);
    if (p.reshape && p.reshape !== 'nothing') for (const [k, v] of Object.entries(p.reshape)) query.set(k, String(v));
    return `${BASE}garden/island${p.reshape ? '/reshape' : p.ashore ? '/ashore' : ''}${query.size ? `?${query}` : ''}`;
  }
  if (p.screen === 'life') {
    if (p.creature) query.set('creature', p.creature);
    if (p.lands) query.set('lands', p.lands);
    if (p.family) query.set('family', String(p.family));
    return `${BASE}garden/island/life${query.size ? `?${query}` : ''}`;
  }
  if (p.screen === 'return') {
    for (const [k, v] of Object.entries(p.young ?? {})) if (v !== null) query.set(k, String(v));
    return `${BASE}garden/return/${p.image}${query.size ? `?${query}` : ''}`;
  }
  if (p.screen === 'descent') return `${BASE}garden/descent?${new URLSearchParams({ creature: p.creature })}`;
  if (p.screen === 'portrait') return `${BASE}garden/portrait?${new URLSearchParams({ creature: p.creature, ...(p.alone && { alone: p.alone }) })}`;
  if (p.screen === 'album') return `${BASE}garden/album${p.portrait ? `?${new URLSearchParams({ portrait: p.portrait })}` : ''}`;
  if (p.screen === 'menagerie') {
    if (p.young && 'words' in p.young) query.set('words', p.young.words);
    else if (p.young) query.set('young', p.young.of.join()), query.set('seed', String(p.young.seed)), p.young.takes?.length && query.set('takes', p.young.takes.join());
    if (p.creature) query.set('creature', p.creature);
    if (p.wear) query.set('wear', p.wear);
    if (p.rooted) query.set('rooted', p.rooted);
    if (p.litter !== undefined) query.set('litter', String(p.litter));
    if (p.mates) query.set('mate', p.mates.join());
    if (p.walk) query.set('walk', '');
    return `${BASE}garden/menagerie${query.size ? `?${query}` : ''}`;
  }
  if (p.generation) query.set('generation', p.generation);
  if (p.image) query.set('image', p.image);
  if (p.aside) query.set('aside', '');
  if (p.large) query.set('large', '');
  if (p.tree) query.set('tree', '');
  return `${BASE}evolution/${p.evolution}${query.size ? `?${query}` : ''}`;
}

export const newPasswordLink = (code: string): string => location.origin + write({ screen: 'password', code });

/** The island from above, with an image or a place open if one is said, or being reshaped. */
export const island = (open: { image?: string; place?: string; reshape?: Shaping } = {}, ashore = false): Place & { screen: 'island' } => ({ screen: 'island', ashore, image: open.image ?? null, place: open.place ?? null, reshape: open.reshape ?? null });

/** The menagerie, or some young or described creatures, with one open if it is said. */
export const menagerie = (creature: string | null = null, young: Brood | Described | null = null): Place & { screen: 'menagerie' } => ({ screen: 'menagerie', creature, young });

/** A kind of what stays in one place, or some of its young, with one mate or several, or by itself. */
export const rooted = (kind: string, litter?: number, mates: string[] = []): Place & { screen: 'menagerie' } => ({ ...menagerie(), rooted: kind, ...(litter !== undefined && { litter }), ...(mates.length && { mates }) });

/** The same, seen alive where they live. */
export const walking = (p: Place & { screen: 'menagerie' }): Place => ({ ...p, walk: true });

/** The warm pond, with one of those in it open if it is said. */
export const pond = (symbiont: string | null = null): Place & { screen: 'pond' } => ({ screen: 'pond', symbiont });

/** Where a creature comes from. */
export const descent = (creature: string): Place => ({ screen: 'descent', creature });

/** The portrait of a creature's family, or of one of them alone. */
export const portrait = (creature: string, alone: string | null = null): Place => ({ screen: 'portrait', creature, alone });

/** The album, with a portrait open if one is said. */
export const album = (open: string | null = null): Place & { screen: 'album' } => ({ screen: 'album', portrait: open });

/** Life on the island, where a creature goes ashore if one is said, or a family is open. */
export const life = (creature: string | null = null, more: { lands?: Settling; family?: number } = {}): Place => ({ screen: 'life', creature, ...more });

/** A pattern that came home from the island, or its young. */
export const homecoming = (image: string, young?: Young): Place => ({ screen: 'return', image, ...(young && { young }) });

/** Where a page leads that is opened by its address alone, with nothing before it. Null where a way through Imogene begins. */
export function above(p: Place): Place | null {
  if (p.screen === 'pool') {
    if (p.large || p.tree) return { screen: 'pool', evolution: p.evolution, generation: p.generation, image: p.image };
    return p.image || p.aside ? { screen: 'pool', evolution: p.evolution, generation: p.generation, image: null } : null;
  }
  if (p.screen === 'genes') return p.gene ? { screen: 'genes', gene: null } : null;
  if (p.screen === 'people') return p.of ? { screen: 'people' } : null;
  if (p.screen === 'pond') return p.symbiont ? pond() : null;
  if (p.screen === 'keep' || p.screen === 'return') return { screen: 'garden', kept: true };
  if (p.screen === 'menagerie' && p.walk) return (({ walk: _, ...all }) => all)(p);
  if (p.screen === 'menagerie') return p.young ? menagerie() : p.litter !== undefined ? rooted(p.rooted!) : null;
  if (p.screen === 'descent') return menagerie(p.creature);
  if (p.screen === 'portrait') return menagerie(p.creature);
  if (p.screen === 'island') return p.ashore || p.reshape ? island() : null;
  return null;
}

// ---- the way one came

/** What the browser keeps with each page: its own name, and the page it was opened from. */
type Step = { id: string; from?: { id: string; path: string } };
let count = 0;
const fresh = (): string => `${Date.now()}.${count++}`;
const here = (): string => location.pathname + location.search;

const listeners = new Set<() => void>();
const tell = (): void => listeners.forEach((l) => l());
export function onPlace(l: () => void): () => void {
  listeners.add(l);
  addEventListener('popstate', l);
  return () => {
    listeners.delete(l);
    removeEventListener('popstate', l);
  };
}

/** The page one is on. The same address, opened twice, is two pages: each is found again as it was left. */
export function step(): Step {
  if (!history.state?.id) history.replaceState({ id: fresh() } satisfies Step, '');
  return history.state as Step;
}

/** Go to a place, or put it instead of this one. Where one just came from is gone back to, so that no way is walked twice. */
export function go(p: Place, replace = false): void {
  const to = write(p);
  const { id, from } = step();
  if (to === here()) return;
  if (to === from?.path) return history.back();
  if (replace) history.replaceState(history.state, '', to);
  else history.pushState({ id: fresh(), from: { id, path: here() } } satisfies Step, '', to);
  tell();
}

const readAt = (at: string): Place => {
  const [path, search] = at.split('?');
  return read(path!, search);
};

/** The page of Imogene that this one was opened from. */
export const cameFrom = (): Place | null => (step().from ? readAt(step().from!.path) : null);

export const usePlace = (): Place => readAt(useSyncExternalStore(onPlace, here));
