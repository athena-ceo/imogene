// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Stands in for the living island where there is no graphics card: a dot for each animal, on a flat ground. A touch brings
// down to whoever is first there, or picks another.
import { cells, type Country, survey } from '../src/ecosystem/country';
import type { Sight } from '../src/ecosystem/chronicle';
import type { Bodies } from '../src/ecosystem/near/bodies';
import type { Look } from '../src/ecosystem/near/coats';
import type { Asked, View as Real, Where } from '../src/ecosystem/near/view';
import type { Reef } from '../src/ecosystem/reefs';
import type { Visit } from '../src/ecosystem/near/visit';

const PLAIN = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='9' height='9'%3E%3Crect width='9' height='9' fill='teal'/%3E%3C/svg%3E";
type Spot = { x: number; y: number };

export class View implements Pick<Real, 'country' | 'followed' | 'stride' | 'looks' | 'ready' | 'landing' | 'portrait' | 'sow' | 'middle' | 'fly' | 'above' | 'below' | 'moment' | 'close' | 'far' | 'covered' | 'reefs' | 'reef' | 'reefAt' | 'whereabouts'> {
  followed: number | null = null;
  reefs: readonly Reef[] = [];
  reef: number | null = null;
  far = 170;
  covered = { right: 0, bottom: 0 };
  private canvas = document.createElement('canvas');
  private first: Spot | null = null;
  private visit: Visit | null = null;

  static async open(stage: HTMLElement, { isle: { land }, country }: Where, bodies: Bodies, asked: Asked): Promise<View> {
    return new View(stage, country ?? survey({ height: (x, z) => land.height(x, z), slope: (x, z) => land.slope(x, z), blocked: () => false }), land.plan.sites.landing, bodies, asked);
  }

  private constructor(stage: HTMLElement, readonly country: Country, private home: { x: number; z: number }, private bodies: Bodies, asked: Asked) {
    Object.assign(this.canvas, { width: 176, height: 176 });
    this.canvas.onclick = () => asked.onPick([...(this.visit?.seen.keys() ?? [])].find((id) => id !== this.followed) ?? null, this.first);
    stage.append(this.canvas);
  }

  get landing(): Spot {
    return { x: cells(this.home.x), y: cells(this.home.z) };
  }
  stride = (): number => 0.5;
  looks = (skins: readonly unknown[]): Look[] => skins.map(() => ({ coat: 0.48, coarse: 0.4, strong: 0.5 }));
  ready = async (): Promise<void> => undefined;
  portrait = async (): Promise<string> => PLAIN;
  sow(): void {}
  middle = (): Spot => this.first!;
  fly(to: Spot | null, near = 5): void {
    this.far = to ? near : 170;
    this.first = to ?? this.first;
  }

  private dots(all: Iterable<Spot>): void {
    const pen = this.canvas.getContext('2d')!;
    pen.clearRect(0, 0, 176, 176);
    for (const { x, y } of all) pen.fillRect(x, y, 1, 1);
  }
  reefAt = (): undefined => undefined; // a touch brings down among the animals
  above({ all, tick, reefs }: Sight): void {
    this.visit = null;
    this.reefs = reefs;
    this.first = all.length ? { x: all[1]!, y: all[2]! } : null;
    this.dots(Array.from({ length: all.length / 5 }, (_, k) => ({ x: all[k * 5 + 1]!, y: all[k * 5 + 2]! })));
    this.canvas.dataset.tick = String(tick);
  }
  below(visit: Visit): void {
    this.visit = visit;
    this.reefs = visit.island.reefs.all;
    for (const { animal } of visit.seen.values()) this.bodies.wear(animal.kind, visit.kinds); // it asks for them, as the real one does
    this.dots(visit.seen.values());
  }
  whereabouts = (): Spot | null => (this.followed === null ? null : { x: innerWidth / 2, y: innerHeight * 0.4 });
  moment(): void {}
  close(): void {
    this.canvas.remove();
  }
}
