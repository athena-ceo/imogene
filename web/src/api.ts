// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// What the server offers. Every refusal carries a code, which the screens turn into a sentence.
import type { Tree } from './drawing/plan';

export type Picture = { formula: string; tree: Tree };
export type Individual = Picture & { id: string; generation: string; evolution: string; parents: string[]; shown: number | null; fault: string | null };
export type Generation = { id: string; parent: string | null; place: number; sorted: boolean; images: Individual[] };
export type Evolution = {
  id: string;
  name: string;
  photo: string | null;
  checks_off: string[];
  stem: { id: string; parent: string | null; place: number; images: Picture[] }[];
  generation: Generation;
};
export type Kept = Individual & { kept: string; name: string; photo: string | null; filter: boolean };
export type Family = { photo: string | null; images: Individual[]; children: Individual[]; siblings: Individual[] };
export type Beginning = { origin: 'chance' | 'photo' | 'kept' | 'formula'; character?: string; photo?: string; image?: string; formula?: string };
export type Shown = { shown: number[]; aside: Record<number, string> };
export type Part = 'form' | 'light' | 'colour';

export class Refusal extends Error {
  constructor(
    readonly code: string,
    readonly detail: { message?: string; mistake?: string; about?: Record<string, string | number> } = {},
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

export const photoUrl = (id: string): string => `${import.meta.env.BASE_URL}api/photos/${id}`;

export const api = {
  first: (b: Beginning, seed?: number) => ask<{ seed: number; source: Picture | null; images: Picture[] }>('POST', '/first', { ...b, seed }),
  begin: (b: Beginning, seed: number, s: Shown) => ask<Evolution>('POST', '/evolutions', { ...b, seed, ...s }),
  evolution: (id: string, generation?: string | null) =>
    ask<Evolution>('GET', `/evolutions/${id}${generation ? `?generation=${generation}` : ''}`),
  breed: (generation: string, chosen: string[], keep: Part[], boldness: number) =>
    ask<Evolution>('POST', `/generations/${generation}/breed`, { chosen, keep, boldness }),
  more: (generation: string) => ask<Generation>('POST', `/generations/${generation}/more`),
  show: (generation: string, s: Shown) => ask<Generation>('PUT', `/generations/${generation}/shown`, s),
  family: (image: string) => ask<Family>('GET', `/images/${image}/family`),
  kept: () => ask<Kept[]>('GET', '/kept'),
  keep: (image: string, name: string) => ask<Kept>('PUT', '/kept', { image, name }),
  addPhoto: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return ask<{ id: string; width: number; height: number }>('POST', '/photos', form);
  },
};
