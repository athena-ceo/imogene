// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { defineConfig } from 'vitest/config';

export default defineConfig(({ mode }) => ({
  // the gene catalogue is read from ../genome, so that there is only one
  // a page under test must not reload because a file changed
  server: { fs: { allow: ['..'] }, hmr: mode !== 'steady' },
  test: { include: ['tests/**/*.test.ts'], testTimeout: 60_000 },
}));
