// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Writes what the server tells Claude about creatures, after any change to their genes: node tools/creatures/tell.mjs
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const server = await createServer({ root: fileURLToPath(new URL('../..', import.meta.url)), server: { middlewareMode: true, hmr: false, ws: false }, logLevel: 'error' });
const { LANGUAGE } = await server.ssrLoadModule('/tools/creatures/language.ts');
writeFileSync(new URL('../../../server/app/creatures.txt', import.meta.url), LANGUAGE);
await server.close();
