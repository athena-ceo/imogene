// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

/** Where there is no graphics card, the screens are tested with plain tiles in place of images. */
const inPlace = (find: RegExp, file: string) => ({ find, replacement: fileURLToPath(new URL(file, import.meta.url)) });
const tiles = [inPlace(/^.*\/drawing\/(engine|living)$/, 'tests/tiles.ts'), inPlace(/^.*\/world\/world$/, 'tests/flat.ts'), inPlace(/^.*\/creatures\/menagerie$/, 'tests/flock.ts'), inPlace(/^.*\/rooted\/garden$/, 'tests/bed.ts'), inPlace(/^.*\/creatures\/portraits$/, 'tests/portraits.ts'), inPlace(/^.*\/creatures\/sitting$/, 'tests/sitting.ts'), inPlace(/^\.\/view$/, 'tests/meadow.ts')];

export default defineConfig(({ mode }) => ({
  // the gene catalogue is read from ../genome, so that there is only one
  // a page under test must not reload because a file changed
  plugins: [react()],
  resolve: { alias: process.env.IMAGES === 'off' ? tiles : [] },
  cacheDir: process.env.VITE_CACHE ?? 'node_modules/.vite', // two servers at once, as in the browser tests, need one each
  server: { fs: { allow: ['..'] }, hmr: mode !== 'steady', proxy: { '/api': process.env.IMOGENE_SERVER ?? 'http://localhost:8070' } },
  test: { include: ['tests/**/*.test.ts'], testTimeout: 60_000 },
}));
