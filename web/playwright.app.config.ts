// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The whole application: the real server, an empty database of its own, and a real browser.
import { defineConfig } from '@playwright/test';
import base from './playwright.config';

// GitHub's machines have no graphics card: the screens are tested there with plain tiles in place of images
const tiles = process.env.IMAGES === 'off';
// a slow computer is not a fault: several islands drawn at once can keep a page busy for a while
const PATIENCE = 45_000;

/** A server and the pages in front of it: one open to everyone, and one where people come by invitation, as online, with the public beta or without. */
const stack = (door: 'open' | 'closed' | 'beta', server: number, web: number) => [
  { command: `../server/.venv/bin/python ../server/tests/database.py ${server} ${door}`, url: `http://localhost:${server}/api/health`, reuseExistingServer: false },
  {
    command: `node node_modules/vite/bin/vite.js --mode steady --port ${web} --strictPort`,
    url: `http://localhost:${web}`,
    env: { IMOGENE_SERVER: `http://localhost:${server}`, VITE_CACHE: `node_modules/.vite-${door}` },
    reuseExistingServer: false,
  },
];

export default defineConfig({
  ...base,
  testMatch: ['menu.spec.ts', 'app.spec.ts', 'journey.spec.ts', 'people.spec.ts', 'play.spec.ts', 'moving.spec.ts', 'beta.spec.ts', 'garden-island.spec.ts', 'menagerie.spec.ts', 'album.spec.ts', 'life.spec.ts', 'return.spec.ts', 'way.spec.ts', 'pond.spec.ts', 'help.spec.ts'],
  timeout: 120_000,
  retries: tiles ? 0 : 1, // life there goes its own way each time: one that fails by chance is tried again, and told as « flaky »
  expect: { timeout: PATIENCE },
  use: { ...base.use, ...(tiles && { launchOptions: {} }), actionTimeout: PATIENCE, baseURL: 'http://localhost:3073' },
  projects: [
    { name: 'computer', use: { viewport: { width: 1440, height: 900 } } },
    // the places of the beta are the same for everyone: one test at a time fills them, at both sizes
    { name: 'phone', testIgnore: 'beta.spec.ts', use: { viewport: { width: 390, height: 844 }, hasTouch: true } },
  ],
  webServer: [...stack('open', 8072, 3073), ...stack('closed', 8074, 3075), ...stack('beta', 8078, 3079)],
});
