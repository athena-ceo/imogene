// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { defineConfig } from '@playwright/test';

// The tests that draw need a graphics card: they run on a Mac, before each push (scripts/gate.sh).
export default defineConfig({
  testDir: 'tests',
  // each project has browsers of its own: Chrome rounds differently in the shaders it saved from another page,
  // which would show where drawing.spec.ts compares images dot by dot
  projects: [
    { name: 'images', testMatch: 'drawing.spec.ts' },
    { name: 'worlds', testMatch: ['island.spec.ts', 'creatures.spec.ts', 'sitting.spec.ts', 'near.spec.ts'] },
  ],
  fullyParallel: true,
  workers: 3,
  timeout: 60_000,
  expect: { timeout: 15_000 }, // three worlds drawn at once keep a graphics card busy
  use: {
    baseURL: 'http://localhost:3071',
    channel: 'chrome',
    launchOptions: { args: ['--use-angle=metal'] },
  },
  webServer: { command: 'node node_modules/vite/bin/vite.js --mode steady --port 3071 --strictPort', url: 'http://localhost:3071/bench.html', reuseExistingServer: false },
});
