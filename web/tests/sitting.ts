// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Stands in for creatures who sit for their portrait where there is no graphics card: a flat band for each of them.
import { framed } from '../src/creatures/frame';
import type { Sitting as Real } from '../src/creatures/sitting';

const TINTS = ['teal', 'tomato', 'goldenrod', 'orchid', 'seagreen', 'slateblue'];

export class Sitting implements Pick<Real, 'face' | 'alone' | 'family' | 'taken' | 'start' | 'close'> {
  private canvas = Object.assign(document.createElement('canvas'), { width: 120, height: 150 });

  static async open(...[stage]: Parameters<typeof Real.open>): Promise<Sitting> {
    const s = new Sitting();
    stage.append(s.canvas);
    return s;
  }

  private seat(who: string[], pose: number): void {
    const [g, wide] = [this.canvas.getContext('2d')!, this.canvas.width / who.length];
    who.forEach((_, i) => {
      g.fillStyle = TINTS[(i + pose) % TINTS.length]!;
      g.fillRect(i * wide, 0, wide, this.canvas.height);
    });
  }

  async face(): Promise<null> {
    return null;
  }

  alone(...[{ key }, pose]: Parameters<Real['alone']>): void {
    this.seat([key], pose);
  }

  family(...[{ grand, parents, young }, , pose]: Parameters<Real['family']>): void {
    this.seat([...grand, ...parents, ...young].map((s) => s.key), pose);
  }

  taken(frame: HTMLCanvasElement): Promise<Blob> {
    return framed(this.canvas, frame);
  }

  start(): void {}

  close(): void {
    this.canvas.remove();
  }
}
