// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// What can be done with each kind of object. It is said here and nowhere else: every screen shows the same menu for the same
// kind, in this order, whatever the screen is about.

export const ACTS = ['look', 'breed', 'change', 'place', 'family', 'inside', 'share', 'keep'] as const;
export type Act = (typeof ACTS)[number];

/** The ways to do each. An act that has one way does it at once, and one that has several asks which. */
export const OFFERS = {
  image: { look: ['large'], breed: ['young', 'cross'], change: ['say', 'edit'], place: ['creature', 'island', 'shape', 'pond'], family: ['tree'], inside: ['formula'], share: ['share', 'download'], keep: ['keep'] },
  creature: { look: ['follow'], breed: ['young', 'cross'], change: ['say', 'skin'], place: ['ashore', 'pond'], family: ['tree', 'born'], inside: ['genes', 'mind'], share: ['portrait', 'together'], keep: ['keep'] },
  symbiont: { look: ['closer'], breed: ['grow'], change: ['edit'], place: ['image', 'animal'], family: ['line'], inside: ['formula'], keep: ['keep'] },
  photo: { look: ['large'], breed: ['filters'], place: ['creature', 'island'], keep: ['keep'] },
  portrait: { look: ['large'], family: ['sitter'], share: ['share', 'download'], keep: ['keep'] },
  rooted: { look: ['closer'], breed: ['young'], family: ['before', 'first'], inside: ['grows'] },
  plant: { look: ['closer'], breed: ['young', 'cross'], family: ['before', 'first'], inside: ['grows'] },
  reef: { look: ['closer'], family: ['origin', 'another'], inside: ['life'] },
} as const satisfies Record<string, Partial<Record<Act, readonly string[]>>>;

export type Sort = keyof typeof OFFERS;
type Offers = typeof OFFERS;
type Named<T> = T extends readonly string[] ? T[number] : never;

/** What a screen says of each way: all of them, or it does not compile. Null is for what this account or this device cannot do
 * anywhere. */
export type Does<S extends Sort, W> = { [A in keyof Offers[S]]: { [N in Named<Offers[S][A]>]: W | null } };

/** What the ways are called, where there is a choice. */
export type WayNames = { [S in Sort]: { [A in keyof Offers[S] as Offers[S][A] extends readonly [string] ? never : A]: Record<Named<Offers[S][A]>, string> } };

export type Offered<W> = { act: Act; ways: { name: string; way: W }[] };
/** The acts of one object in their order, without those that nothing can be done about here. */
export function offered<S extends Sort, W>(sort: S, does: Does<S, W>): Offered<W>[] {
  const all = OFFERS[sort] as Partial<Record<Act, readonly string[]>>;
  const said = does as Partial<Record<Act, Record<string, W | null>>>;
  return ACTS.flatMap((act) => {
    const ways = (all[act] ?? []).flatMap((name) => (said[act]![name] ? [{ name, way: said[act]![name]! }] : []));
    return ways.length ? [{ act, ways }] : [];
  });
}
