// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Looks at the built island from several places: node tools/world/shots.mjs folder [x,z,turn,tilt …]
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const [folder, ...places] = process.argv.slice(2);
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 1500)));
page.on('pageerror', (e) => console.log(e.stack.slice(0, 1200)));
await page.goto(new URL('../../../imogene-island.html', import.meta.url).href);
await page.waitForFunction(() => window.island, null, { timeout: 60_000 });
console.log('opened in', await page.evaluate(() => Math.round(window.island.opened)), 'ms', await page.evaluate(() => { const r = window.island.renderer.info; return JSON.stringify({ ...r.memory }); }));
await page.evaluate(() => { window.island.land(); });
for (const [i, place] of places.entries()) {
  const [x, z, turn, tilt] = place.split(',').map(Number);
  await page.evaluate(([x, z, turn, tilt]) => { const { walker } = window.island; walker.at = { x, z }; walker.turn = turn; walker.tilt = tilt; walker.walked = 20; }, [x, z, turn, tilt]);
  await page.waitForTimeout(1300);
  await page.screenshot({ path: `${folder}/view${i}.jpg`, type: 'jpeg', quality: 84 });
}
await browser.close();
