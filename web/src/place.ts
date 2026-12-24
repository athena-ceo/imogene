// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The address says where the person is, and nothing else remembers it.
import { useSyncExternalStore } from 'react';

export type Place =
  | { screen: 'start' }
  | { screen: 'pool'; evolution: string; generation: string | null; image: string | null; aside?: boolean }
  | { screen: 'garden'; kept: boolean }
  | { screen: 'island'; ashore: boolean; image: string | null; place: string | null } // the image or the place that is open
  | { screen: 'keep'; image: string }
  | { screen: 'genes'; gene: string | null }
  | { screen: 'playground' }
  | { screen: 'people' }
  | { screen: 'about' }
  | { screen: 'guide' }
  | { screen: 'ideas' }
  | { screen: 'data' }
  | { screen: 'password'; code: string };

const BASE = import.meta.env.BASE_URL;

export function read(path: string, search = ''): Place {
  const [kind, id, more] = path.slice(BASE.length).split('/');
  const query = new URLSearchParams(search);
  if (!kind && query.get('password')) return { screen: 'password', code: query.get('password')! };
  if (kind === 'your-data') return { screen: 'data' };
  if (kind === 'evolution' && id)
    return { screen: 'pool', evolution: id, generation: query.get('generation'), image: query.get('image'), ...(query.has('aside') && { aside: true }) };
  if (kind === 'garden' && id === 'island') return { screen: 'island', ashore: more === 'ashore', image: query.get('image'), place: query.get('place') };
  if (kind === 'garden') return { screen: 'garden', kept: id === 'kept' };
  if (kind === 'genes') return { screen: 'genes', gene: id || null };
  if (kind === 'playground' || kind === 'people' || kind === 'about' || kind === 'guide' || kind === 'ideas') return { screen: kind };
  if (kind === 'keep' && id) return { screen: 'keep', image: id };
  return { screen: 'start' };
}

export function write(p: Place): string {
  if (p.screen === 'start') return BASE;
  if (p.screen === 'password') return `${BASE}?password=${p.code}`;
  if (p.screen === 'data') return `${BASE}your-data`;
  if (p.screen === 'genes') return `${BASE}genes${p.gene ? `/${p.gene}` : ''}`;
  if (p.screen === 'playground' || p.screen === 'people' || p.screen === 'about' || p.screen === 'guide' || p.screen === 'ideas') return `${BASE}${p.screen}`;
  if (p.screen === 'keep') return `${BASE}keep/${p.image}`;
  if (p.screen === 'garden') return `${BASE}garden${p.kept ? '/kept' : ''}`;
  const query = new URLSearchParams();
  if (p.screen === 'island') {
    if (p.image) query.set('image', p.image);
    if (p.place) query.set('place', p.place);
    return `${BASE}garden/island${p.ashore ? '/ashore' : ''}${query.size ? `?${query}` : ''}`;
  }
  if (p.generation) query.set('generation', p.generation);
  if (p.image) query.set('image', p.image);
  if (p.aside) query.set('aside', '');
  return `${BASE}evolution/${p.evolution}${query.size ? `?${query}` : ''}`;
}

/** The invitation in an address, which is opened once and then leaves it. */
export const invitation = (search: string): string | null => new URLSearchParams(search).get('invite');
export const invitationLink = (code: string): string => `${location.origin}${BASE}?invite=${code}`;
export const newPasswordLink = (code: string): string => location.origin + write({ screen: 'password', code });

/** The island from above, with an image or a place open if one is said. */
export const island = (open: { image?: string; place?: string } = {}, ashore = false): Place & { screen: 'island' } => ({ screen: 'island', ashore, image: open.image ?? null, place: open.place ?? null });

const listeners = new Set<() => void>();

export function go(p: Place, replace = false): void {
  // the browser keeps with each page the one it was opened from, also when it is loaded again
  if (replace) history.replaceState(history.state, '', write(p));
  else history.pushState({ from: location.pathname + location.search }, '', write(p));
  listeners.forEach((l) => l());
}

const readAt = (at: string): Place => {
  const [path, search] = at.split('?');
  return read(path!, search);
};

/** The page of Imogene that this one was opened from, to go back to. */
export const cameFrom = (): Place | null => (history.state?.from ? readAt(history.state.from as string) : null);

export function usePlace(): Place {
  return readAt(useSyncExternalStore(
    (l) => {
      listeners.add(l);
      addEventListener('popstate', l);
      return () => {
        listeners.delete(l);
        removeEventListener('popstate', l);
      };
    },
    () => location.pathname + location.search,
  ));
}
