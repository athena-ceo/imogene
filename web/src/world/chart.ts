// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { Color } from 'three';
import type { Isle } from './isle';

/** Draw a land as a map, in the colours of its climate. */
export function chart(canvas: HTMLCanvasElement, { land: l, nature }: Isle): void {
  const { colours } = nature.climate;
  const size = canvas.width;
  const g = canvas.getContext('2d')!;
  const dots = g.createImageData(size, size);
  for (let k = 0; k < size * size; k++) {
    const [x, z] = [((k % size) / size - 0.5) * 200, (Math.floor(k / size) / size - 0.5) * 200];
    const h = l.height(x, z);
    const lit = 1 + 0.35 * Math.max(-1, Math.min(1, l.height(x + 1.5, z + 1) - l.height(x - 1.5, z - 1)));
    const c3 = new Color(h < 0 ? colours.sea[1] : h < l.plan.dry ? colours.sand[0] : l.slope(x, z) > 0.8 ? colours.cliff[1] : colours.moss[1]);
    if (h < 0) c3.multiplyScalar(1 + Math.max(h, -8) / 14);
    dots.data.set([...c3.multiplyScalar(lit).convertLinearToSRGB().toArray().map((v) => v * 255), 255], k * 4);
  }
  g.putImageData(dots, 0, 0);
}
