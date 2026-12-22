// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The address says where the person is, and nothing else remembers it.
import { useSyncExternalStore } from 'react';

export type Place =
  | { screen: 'start' }
  | { screen: 'pool'; evolution: string; generation: string | null; image: string | null }
  | { screen: 'keep'; image: string };

const BASE = import.meta.env.BASE_URL;

export function read(path: string, search = ''): Place {
  const [kind, id] = path.slice(BASE.length).split('/');
  const query = new URLSearchParams(search);
  if (kind === 'evolution' && id) return { screen: 'pool', evolution: id, generation: query.get('generation'), image: query.get('image') };
  if (kind === 'keep' && id) return { screen: 'keep', image: id };
  return { screen: 'start' };
}

export function write(p: Place): string {
  if (p.screen === 'start') return BASE;
  if (p.screen === 'keep') return `${BASE}keep/${p.image}`;
  const query = new URLSearchParams();
  if (p.generation) query.set('generation', p.generation);
  if (p.image) query.set('image', p.image);
  return `${BASE}evolution/${p.evolution}${query.size ? `?${query}` : ''}`;
}

const listeners = new Set<() => void>();
addEventListener('popstate', () => listeners.forEach((l) => l()));

export function go(p: Place, replace = false): void {
  history[replace ? 'replaceState' : 'pushState'](null, '', write(p));
  listeners.forEach((l) => l());
}

export function usePlace(): Place {
  const at = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => location.pathname + location.search,
  );
  const [path, search] = at.split('?');
  return read(path!, search);
}
