// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import type { Rooted } from './genome';
import { bodyOf } from './grow';

const here = self as unknown as { onmessage: (e: MessageEvent<Rooted>) => void; postMessage: (v: unknown, moved: Transferable[]) => void };
here.onmessage = ({ data }) => {
  const flesh = bodyOf(data);
  here.postMessage(flesh, [flesh.index.buffer, ...Object.values(flesh.parts).map((p) => p.buffer)]);
};
