// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// A country, or a whole moment, as few bytes to keep on the server, and back again without losing anything.
import { CELLS, type Country } from './country';
import type { Moment } from './ecosystem';
import { LAYERS } from './ground';

const through = async (bytes: Uint8Array<ArrayBuffer>, by: CompressionStream | DecompressionStream): Promise<Uint8Array<ArrayBuffer>> => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(by)).arrayBuffer());

/** What can be written as text, then lists of numbers, each half as precise as a number is here. */
async function pack(words: unknown, lists: Float32Array[]): Promise<Uint8Array<ArrayBuffer>> {
  const text = new TextEncoder().encode(JSON.stringify(words));
  const head = Math.ceil((8 + text.length) / 4) * 4;
  const out = new Uint8Array(head + lists.reduce((n, l) => n + 4 + l.byteLength, 0));
  const view = new DataView(out.buffer);
  view.setUint32(0, text.length, true);
  view.setUint32(4, lists.length, true);
  out.set(text, 8);
  let at = head;
  for (const l of lists) {
    view.setUint32(at, l.length, true);
    out.set(new Uint8Array(l.buffer, l.byteOffset, l.byteLength), at + 4);
    at += 4 + l.byteLength;
  }
  return through(out, new CompressionStream('gzip'));
}
async function unpack(bytes: Uint8Array<ArrayBuffer>): Promise<[unknown, Float32Array[]]> {
  const all = await through(bytes, new DecompressionStream('gzip'));
  const view = new DataView(all.buffer);
  const length = view.getUint32(0, true);
  let at = Math.ceil((8 + length) / 4) * 4;
  const lists = Array.from({ length: view.getUint32(4, true) }, () => {
    const n = view.getUint32(at, true);
    const list = new Float32Array(all.buffer, at + 4, n);
    at += 4 + 4 * n;
    return list;
  });
  return [JSON.parse(new TextDecoder().decode(all.subarray(8, 8 + length))), lists];
}

/** Written as text, a number comes back as it was. */
const plain = <T extends { [k: string]: unknown }>(v: T): object => Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x instanceof Float64Array ? [...x] : x]));

export const packed = ({ season, animals, kinds, ...counts }: Moment): Promise<Uint8Array<ArrayBuffer>> =>
  pack({ ...counts, animals: animals.map((a) => ({ ...plain(a), unborn: a.unborn && plain(a.unborn) })), kinds: kinds.map(plain) }, LAYERS.map((l) => season[l]));
export async function unpacked(bytes: Uint8Array<ArrayBuffer>): Promise<Moment> {
  const [words, lists] = await unpack(bytes);
  const { animals, kinds, ...counts } = words as Moment;
  return {
    ...counts,
    animals: animals.map((a) => ({ ...a, genes: Float64Array.from(a.genes), unborn: a.unborn && { ...a.unborn, genes: Float64Array.from(a.unborn.genes) } })),
    kinds: kinds.map((k) => ({ ...k, first: Float64Array.from(k.first) })),
    season: Object.fromEntries(LAYERS.map((l, i) => [l, lists[i]!])) as Moment['season'],
  };
}

export const mapped = ({ land, hue }: Country): Promise<Uint8Array<ArrayBuffer>> => pack(null, [Float32Array.from(land, (v, k) => (v ? hue[k]! : -1))]);
export async function unmapped(bytes: Uint8Array<ArrayBuffer>): Promise<Country> {
  const [, [all]] = await unpack(bytes);
  if (all?.length !== CELLS) throw new Error('not a country');
  return { land: Uint8Array.from(all, (v) => Number(v >= 0)), hue: Float64Array.from(all, (v) => Math.max(0, v)) };
}
