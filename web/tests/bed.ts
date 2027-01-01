// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Stands in for the garden of the seabed where there is no graphics card: the page says what it would show.
import type { Bed, Garden as Real } from '../src/rooted/garden';

export class Garden {
  still: Real['still'] = null;
  under = (): null => null;
  async show({ garden, litter }: Bed): Promise<void> {
    // bodies take time to grow
    await new Promise((r) => setTimeout(r, 200));
    document.documentElement.dataset.bed = (litter ?? Object.values(garden)).map((k) => k.name).join();
  }
  moment(): void {}
  close(): void {
    delete document.documentElement.dataset.bed;
  }
}
