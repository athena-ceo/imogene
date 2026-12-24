// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { defineConfig } from '@playwright/test';

// The tests that draw need a graphics card: they run on a Mac, before each push (scripts/gate.sh).
export default defineConfig({
  testDir: 'tests',
  testMatch: ['drawing.spec.ts', 'island.spec.ts'],
  fullyParallel: true,
  workers: 3,
  timeout: 60_000,
  use: {
    baseURL: 'http://localhost:3071',
    channel: 'chrome',
    launchOptions: { args: ['--use-angle=metal'] },
  },
  webServer: { command: 'node node_modules/vite/bin/vite.js --mode steady --port 3071 --strictPort', url: 'http://localhost:3071/bench.html', reuseExistingServer: false },
});
