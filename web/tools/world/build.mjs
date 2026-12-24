// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The island as one page that opens by itself: node tools/world/build.mjs [out.html]
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const root = fileURLToPath(new URL('../..', import.meta.url));
const out = process.argv[2] ?? `${root}/../imogene-island.html`;
const made = await build({
  root, configFile: false, logLevel: 'error', define: { 'process.env.NODE_ENV': '"production"' },
  build: { write: false, lib: { entry: `${root}/src/world/page.ts`, formats: ['iife'], name: 'x', fileName: 'p' } },
});
const code = (Array.isArray(made) ? made[0] : made).output[0].code.replaceAll('</script', '<\\/script');
const html = readFileSync(`${root}/world.html`, 'utf8').replace(/<script type="module".*?<\/script>/, () => `<script>${code}</script>`);
writeFileSync(out, html);
console.log(out, `${Math.round(html.length / 1024)} KB`);
