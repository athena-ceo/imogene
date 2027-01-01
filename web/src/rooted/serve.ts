// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import type { Flesh } from './tissue';

/** What a worker does all day: a body for each genome it is given, handed over rather than copied. */
export function serve<K>(bodyOf: (k: K) => Flesh): void {
  const here = self as unknown as { onmessage: (e: MessageEvent<K>) => void; postMessage: (v: unknown, moved: Transferable[]) => void };
  here.onmessage = ({ data }) => {
    const flesh = bodyOf(data);
    here.postMessage(flesh, [flesh.index.buffer, ...Object.values(flesh.parts).map((p) => p.buffer)]);
  };
}
