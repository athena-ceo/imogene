// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig(({ mode }) => ({
  // the gene catalogue is read from ../genome, so that there is only one
  // a page under test must not reload because a file changed
  plugins: [react()],
  cacheDir: process.env.VITE_CACHE ?? 'node_modules/.vite', // two servers at once, as in the browser tests, need one each
  server: { fs: { allow: ['..'] }, hmr: mode !== 'steady', proxy: { '/api': process.env.IMOGENE_SERVER ?? 'http://localhost:8070' } },
  test: { include: ['tests/**/*.test.ts'], testTimeout: 60_000 },
}));
