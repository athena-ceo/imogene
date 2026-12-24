// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Stands in for the drawing engine where there is no graphics card: a plain tile for each expression, always the same for
// the same one, with the photo behind it if it uses one. The screens are tested with it on GitHub; images never are.
import type { Engine as Real, Photo } from '../src/drawing/engine';
import type { Life, LivingEngine as Moving } from '../src/drawing/living';
import type { Tree } from '../src/drawing/plan';

export class Engine implements Pick<Real, 'canvas' | 'setPhotos' | 'sheet' | 'read' | 'large' | 'prepare' | 'problem'> {
  readonly canvas = document.createElement('canvas');
  private g = this.canvas.getContext('2d', { willReadFrequently: true })!;
  private photos: Photo[] = [];

  setPhotos(photos: Photo[]): void {
    this.photos = photos;
  }

  sheet(trees: Tree[], width: number, height: number, columns: number): void {
    const rows = Math.ceil(trees.length / columns);
    Object.assign(this.canvas, { width: width * columns, height: height * rows });
    // as in the real one, a sheet begins at its bottom row
    trees.forEach((tree, i) => this.tile(tree, (i % columns) * width, (rows - 1 - Math.floor(i / columns)) * height, width, height));
  }

  read(count: number, width: number, height: number, columns: number): Uint8Array[] {
    return Array.from({ length: count }, (_, i) => {
      const y = this.canvas.height - (Math.floor(i / columns) + 1) * height;
      const { data } = this.g.getImageData((i % columns) * width, y, width, height);
      const row = width * 4;
      const tile = new Uint8Array(data.length);
      for (let k = 0; k < height; k++) tile.set(data.subarray(k * row, (k + 1) * row), (height - 1 - k) * row);
      return tile;
    });
  }

  large(tree: Tree, width: number, height: number): void {
    this.sheet([tree], width, height, 1);
  }

  async prepare(): Promise<void> {}

  problem(): number {
    return 0;
  }

  private tile(tree: Tree, x: number, y: number, width: number, height: number): void {
    const { g } = this;
    const text = JSON.stringify(tree);
    let state = 2166136261;
    for (const c of text) state = Math.imul(state ^ c.charCodeAt(0), 16777619);
    const chance = (): number => {
      state = Math.imul(state ^ (state >>> 15), 2246822507) + 0x6d2b79f5;
      return ((state ^ (state >>> 13)) >>> 0) / 2 ** 32;
    };
    const photo = this.photos[text.includes('"photo2"') && !text.includes('"photo"') ? 1 : 0];
    const seen = photo && /"photo2?"/.test(text);
    g.save();
    g.beginPath();
    g.rect(x, y, width, height);
    g.clip();
    g.fillStyle = `hsl(${chance() * 360} 60% ${15 + chance() * 20}%)`;
    g.fillRect(x, y, width, height);
    if (seen) g.drawImage(photo, x, y, width, height);
    // a bare photo stays as it is: it is what the others are compared with
    if (text.length > 40) {
      g.globalAlpha = seen ? 0.25 : 1;
      for (let i = 0; i < 4; i++) {
        g.fillStyle = `hsl(${chance() * 360} 70% ${50 + chance() * 35}%)`;
        g.beginPath();
        g.ellipse(x + chance() * width, y + chance() * height, (0.12 + chance() * 0.25) * width, (0.12 + chance() * 0.25) * height, chance() * 3, 0, 7);
        g.fill();
      }
    }
    g.restore();
  }
}

/** In place of the engine that moves an image: the same tile, drifting. */
export class LivingEngine extends Engine implements Pick<Moving, 'moment' | 'settle'> {
  moment(tree: Tree, seconds: number, _: Life, width: number, height: number): void {
    // the settings of a moving image change all the time, and a tile is made of them: only its genes count here
    this.sheet([JSON.parse(JSON.stringify(tree).replace(/-?\d+(\.\d+)?(e-?\d+)?(?=[,\]])/g, '0')) as Tree], width, height, 1);
    const g = this.canvas.getContext('2d')!;
    g.drawImage(this.canvas, Math.sin(seconds) * width * 0.2, 0);
  }

  settle(): void {}
}
