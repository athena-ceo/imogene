// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { defineConfig } from '@playwright/test';

// On GitHub there is no graphics card: Chrome draws in software there, slowly but by the same rules.
const software = !!process.env.CI;

export default defineConfig({
  testDir: 'tests',
  testMatch: 'drawing.spec.ts',
  fullyParallel: true,
  workers: software ? 2 : 3,
  timeout: software ? 480_000 : 60_000,
  use: {
    baseURL: 'http://localhost:3071',
    channel: 'chrome',
    launchOptions: { args: software ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--use-angle=metal'] },
  },
  webServer: { command: 'node node_modules/vite/bin/vite.js --mode steady --port 3071 --strictPort', url: 'http://localhost:3071/bench.html', reuseExistingServer: false },
});
