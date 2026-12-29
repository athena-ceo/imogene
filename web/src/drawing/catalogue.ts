// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The gene catalogue is the Python library's own file: every gene is described once.
import data from '../../../genome/imogene_genome/genes.json';

export type Type = 'number' | 'place' | 'colour' | 'picture' | 'truth';
export type Setting = { min: number; max: number; whole?: boolean; seed?: boolean; name?: string };
export type Gene = { gives: Type | 'T'; takes: (Type | 'T' | Setting)[]; about: string; glsl: string; pass?: string; softens?: number; repeats?: number; within?: string; colours?: string };

export const GENES = data.genes as unknown as Record<string, Gene>;
/** The names of colours, by their six hexadecimal digits. */
export const COLOUR_NAMES = Object.fromEntries(Object.entries(data.colours as Record<string, string>).map(([name, hex]) => [hex, name]));
/** Six hexadecimal digits as red, green and blue, from 0 to 1. */
export const rgbOf = (hex: string): [number, number, number] => [0, 2, 4].map((i) => +(parseInt(hex.slice(i, i + 2), 16) / 255).toPrecision(6)) as [number, number, number];
/** Each colour that has a name. */
export const COLOURS = Object.fromEntries(Object.entries(COLOUR_NAMES).map(([hex, name]) => [name, { rgb: rgbOf(hex) }]));
export const isSetting = (t: Type | 'T' | Setting): t is Setting => typeof t === 'object';
/** Genes that have no page in the library. */
export const UNSHOWN: ReadonlySet<string> = new Set(data.unshown);
/** The two settings of a motion, and the ways an image can move. */
export const MOTION = data.motion as { takes: Setting[]; rhythms: Record<string, string> };
export const CONVERT = data.convert as Record<string, string>;
