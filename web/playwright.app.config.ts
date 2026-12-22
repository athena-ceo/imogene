// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The whole application: the real server, an empty database of its own, and a real browser.
import { defineConfig } from '@playwright/test';
import base from './playwright.config';

const [SERVER, WEB] = [8072, 3073];

export default defineConfig({
  ...base,
  testMatch: 'app.spec.ts',
  expect: { timeout: process.env.CI ? 60_000 : 15_000 },
  use: { ...base.use, actionTimeout: process.env.CI ? 60_000 : 15_000, baseURL: `http://localhost:${WEB}` },
  projects: [
    { name: 'computer', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'phone', use: { viewport: { width: 390, height: 844 }, hasTouch: true } },
  ],
  webServer: [
    { command: `../server/.venv/bin/python ../server/tests/database.py ${SERVER}`, url: `http://localhost:${SERVER}/api/health`, reuseExistingServer: false },
    {
      command: `node node_modules/vite/bin/vite.js --mode steady --port ${WEB} --strictPort`,
      url: `http://localhost:${WEB}`,
      env: { IMOGENE_SERVER: `http://localhost:${SERVER}` },
      reuseExistingServer: false,
    },
  ],
});
