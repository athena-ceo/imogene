// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The whole application: the real server, an empty database of its own, and a real browser.
import { defineConfig } from '@playwright/test';
import base from './playwright.config';

// without a graphics card the same screens are drawn with fewer pixels, and tissue grows in fewer steps: what the screens
// do is tested here, and how images look in drawing.spec.ts
const slow = !!process.env.CI;
const scale = slow ? { deviceScaleFactor: 0.3 } : {};

/** A server and the pages in front of it: one open to everyone, and one where people come by invitation, as online. */
const stack = (door: 'open' | 'closed', server: number, web: number) => [
  { command: `../server/.venv/bin/python ../server/tests/database.py ${server} ${door}`, url: `http://localhost:${server}/api/health`, reuseExistingServer: false },
  {
    command: `node node_modules/vite/bin/vite.js --mode steady --port ${web} --strictPort`,
    url: `http://localhost:${web}`,
    env: { IMOGENE_SERVER: `http://localhost:${server}`, VITE_CACHE: `node_modules/.vite-${door}`, ...(slow && { VITE_SHARE_OF_STEPS: '0.05' }) },
    reuseExistingServer: false,
  },
];

export default defineConfig({
  ...base,
  testMatch: ['app.spec.ts', 'people.spec.ts'],
  expect: { timeout: slow ? 120_000 : 15_000 },
  use: { ...base.use, actionTimeout: slow ? 120_000 : 15_000, baseURL: 'http://localhost:3073' },
  projects: [
    { name: 'computer', use: { viewport: { width: 1440, height: 900 }, ...scale } },
    { name: 'phone', use: { viewport: { width: 390, height: 844 }, hasTouch: true, ...scale } },
  ],
  webServer: [...stack('open', 8072, 3073), ...stack('closed', 8074, 3075)],
});
