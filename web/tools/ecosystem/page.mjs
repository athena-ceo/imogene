// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The mock-up of life on the island as one file that opens by itself: node tools/ecosystem/page.mjs near.html file.html
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

// what works beside the page has to come with it
const within = { name: 'within', enforce: 'pre', transform: (code, id) => (/\.tsx?$/.test(id) ? code.replaceAll("?worker'", "?worker&inline'") : undefined) };
const root = fileURLToPath(new URL('../..', import.meta.url));
const { output } = await build({ root, plugins: [within], logLevel: 'error', build: { write: false, assetsInlineLimit: 1e9, cssCodeSplit: false, target: 'es2023', rollupOptions: { input: `${root}/${process.argv[2]}`, output: { codeSplitting: false } } } });
const text = (f) => (typeof f.source === 'string' ? f.source : Buffer.from(f.source).toString());
const css = output.filter((f) => f.fileName.endsWith('.css')).map(text).join('\n');
const code = output.find((f) => f.type === 'chunk').code.replaceAll('</script', '<\\/script');
const html = text(output.find((f) => f.fileName.endsWith('.html')))
  .replace(/<script type="module"[^>]*><\/script>/, '')
  .replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${css}</style>`)
  .replace('</body>', () => `<script type="module">${code}</script></body>`);
writeFileSync(process.argv[3], html);
console.log(`${Math.round(html.length / 1024)} KB`);
