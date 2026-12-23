// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// A contact sheet of a first generation: node tools/sheet.mjs --out page.png [--count 100] [--seed 1] [--photo file [--photo another]] [--columns 10] [--all]
// Images the built-in checks set aside are left out, and counted; --all shows them too.
// --formulas prints the formula of each image shown, numbered along the rows.
// --measures prints contrast, busyness and detail for each image shown.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { breed } from './genome.mjs';

const { values: o } = parseArgs({
  options: {
    out: { type: 'string', default: 'sheet.png' },
    count: { type: 'string', default: '100' },
    seed: { type: 'string', default: '1' },
    columns: { type: 'string', default: '10' },
    width: { type: 'string', default: '320' },
    photo: { type: 'string', multiple: true, default: [] },
    all: { type: 'boolean', default: false },
    formulas: { type: 'boolean', default: false },
    measures: { type: 'boolean', default: false },
  },
});
const root = fileURLToPath(new URL('..', import.meta.url));
const wanted = Number(o.count);
const images = breed(Math.ceil(wanted * 1.8), Number(o.seed), ['--photos', String(o.photo.length)]);
const photos = o.photo.map((p) => `data:image/*;base64,${readFileSync(p).toString('base64')}`);

const server = await createServer({ root, server: { port: 0 }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal'] });
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error(e.message));
  await page.goto(`http://localhost:${server.httpServer.address().port}/bench.html`);
  await page.waitForFunction(() => window.bench);
  const { picture, aside, shown, measures } = await page.evaluate(
    async ({ trees, photos, wanted, columns, width, all }) => {
      const { Engine, checks } = window.bench;
      const engine = new Engine();
      let shape = 3 / 4;
      if (photos.length) {
        const images = photos.map((src) => Object.assign(new Image(), { src }));
        await Promise.all(images.map((i) => i.decode()));
        engine.setPhotos(images);
        shape = images[0].height / images[0].width;
      }
      const even = (v) => 2 * Math.round(v / 2);
      const [w, h] = [48, even(48 * shape)];
      engine.sheet(trees, w, h, 16);
      const kept = [];
      const measures = [];
      const shown = [];
      // an image that is only a photo again is a twin of it
      const looks = [];
      if (photos.length) {
        for (const name of ['photo', 'photo2'].slice(0, photos.length)) {
          engine.sheet([['free', ['look', [name]]]], w, h, 1);
          looks.push(checks.measure(engine.read(1, w, h, 1)[0], w, h));
        }
        engine.sheet(trees, w, h, 16);
      }
      const aside = {};
      engine.read(trees.length, w, h, 16).forEach((pixels, i) => {
        if (kept.length === wanted) return;
        const look = checks.measure(pixels, w, h);
        const fault = checks.fault(look, looks);
        if (fault) aside[fault] = (aside[fault] ?? 0) + 1;
        if (fault && !all) return;
        kept.push(trees[i]);
        shown.push(i);
        looks.push(look);
        measures.push([look.contrast, look.busy, look.detail].map((v) => v.toFixed(3)).join(' '));
      });
      const height = even(width * shape);
      const sheet = document.createElement('canvas');
      const gap = 6;
      sheet.width = columns * (width + gap) + gap;
      sheet.height = Math.ceil(kept.length / columns) * (height + gap) + gap;
      const paper = sheet.getContext('2d');
      paper.fillStyle = '#0a1a30';
      paper.fillRect(0, 0, sheet.width, sheet.height);
      paper.imageSmoothingQuality = 'high';
      for (let i = 0; i < kept.length; i++) {
        engine.sheet([kept[i]], width * 2, height * 2, 1);
        paper.drawImage(engine.canvas, gap + (i % columns) * (width + gap), gap + Math.floor(i / columns) * (height + gap), width, height);
      }
      return { picture: sheet.toDataURL('image/png'), aside, shown, measures };
    },
    { trees: images.map((i) => i.tree), photos, wanted, columns: Number(o.columns), width: Number(o.width), all: o.all },
  );
  writeFileSync(o.out, Buffer.from(picture.split(',')[1], 'base64'));
  if (o.formulas) shown.forEach((at, i) => console.log(i + 1, images[at].text));
  if (o.measures) measures.forEach((m, i) => console.log(i + 1, m));
  console.log(`${o.out}: ${shown.length} images; set aside: ${JSON.stringify(aside)}`);
} finally {
  await browser.close();
  await server.close();
}
