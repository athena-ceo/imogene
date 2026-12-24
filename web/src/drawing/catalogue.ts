// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The gene catalogue is the Python library's own file: every gene is described once.
import data from '../../../genome/imogene_genome/genes.json';

export type Type = 'number' | 'place' | 'colour' | 'picture';
export type Setting = { min: number; max: number; whole?: boolean; seed?: boolean; name?: string };
export type Gene = { gives: Type | 'T'; takes: (Type | 'T' | Setting)[]; about: string; glsl: string; pass?: string; softens?: number };

export const GENES = data.genes as unknown as Record<string, Gene>;
/** The names of colours, by their six hexadecimal digits. */
export const COLOUR_NAMES = Object.fromEntries(Object.entries(data.colours as Record<string, string>).map(([name, hex]) => [hex, name]));
export const isSetting = (t: Type | 'T' | Setting): t is Setting => typeof t === 'object';
export const CONVERT = data.convert as Record<string, string>;
