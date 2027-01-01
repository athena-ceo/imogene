// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Stands in for the menagerie where there is no graphics card: a flat band in place of each creature.
import type { Menagerie as Real, Shown } from '../src/creatures/menagerie';

type Pick = Parameters<typeof Real.open>[3];

export class Menagerie implements Pick_<Real> {
  private canvas = document.createElement('canvas');
  private shown: readonly Shown[] = [];

  static async open(stage: HTMLElement, _where: unknown, _wardrobe: unknown, onPick: Pick): Promise<Menagerie> {
    return new Menagerie(stage, onPick);
  }

  private constructor(stage: HTMLElement, onPick: Pick) {
    this.canvas.onclick = (e) => onPick((this.shown[Math.floor((e.clientX / innerWidth) * this.shown.length)] ?? null) as never, null);
    stage.append(this.canvas);
  }

  keyOf(a: unknown): string | null {
    return (a as Shown | null)?.key ?? null;
  }

  async show(list: readonly Shown[]): Promise<void> {
    this.shown = list;
    this.canvas.dataset.wearing = list.map((s) => s.skin.id).join();
  }

  look(key: string | null): void {
    this.canvas.dataset.followed = key ?? '';
  }

  covered = 0;
  garden: Real['garden'] = null;

  whereabouts(): { x: number; y: number } | null {
    const n = this.shown.findIndex((s) => s.key === this.canvas.dataset.followed);
    return n < 0 ? null : { x: ((n + 0.5) / this.shown.length) * innerWidth, y: innerHeight * 0.4 };
  }

  start(): void {}

  close(): void {
    this.canvas.remove();
  }
}

type Pick_<T> = { [K in Extract<keyof T, 'show' | 'look' | 'start' | 'close' | 'keyOf' | 'covered' | 'garden' | 'whereabouts'>]: T[K] };
