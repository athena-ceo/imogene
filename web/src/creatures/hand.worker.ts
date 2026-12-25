// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { serve, type Wish } from './nursery';

const here = self as unknown as { onmessage: (e: MessageEvent<Wish>) => void; postMessage: (v: unknown, moved: Transferable[]) => void };
here.onmessage = ({ data }) => {
  const born = serve(data);
  const { position, index, rings, weights } = born.flesh;
  here.postMessage(born, [position.buffer, index.buffer, rings.buffer, weights.buffer] as Transferable[]);
};
