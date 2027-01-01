// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Stands in for the island where there is no graphics card: flat bands in place of a landscape, one for each place, drawn
// with the tiles that stand in for images.
import { ROLES, type Role } from '../src/world/places';
import type { Planted } from '../src/rooted/garden';
import type { Image } from '../src/world/skins';
import type { Isle } from '../src/world/isle';
import type { Heard, World as Real } from '../src/world/world';
import { Engine } from './tiles';

export class World implements Pick<Real, 'close' | 'plant' | 'dress' | 'show' | 'land' | 'covers' | 'whereabouts'> {
  covers = { right: 0, bottom: 0 };
  private engine = new Engine();
  private canvas = document.createElement('canvas');
  private worn: Record<Role, Image>;

  static async open(stage: HTMLElement, worn: Readonly<Record<Role, Image>>, { nature, land }: Isle, heard: Heard): Promise<World> {
    const world = new World(stage, worn, heard);
    world.canvas.dataset.land = `${nature.seed} ${land.heights.reduce((sum, h) => sum + h, 0).toFixed(3)}`;
    return world;
  }

  private constructor(stage: HTMLElement, worn: Readonly<Record<Role, Image>>, private heard: Heard) {
    this.worn = { ...worn };
    Object.assign(this.canvas, { width: 200, height: ROLES.length * 10 });
    this.canvas.onclick = (e) => heard.onPick(ROLES[Math.floor((e.clientY / innerHeight) * ROLES.length)]!);
    ROLES.forEach((r) => this.band(r));
    stage.append(this.canvas);
  }

  close(): void {
    this.canvas.remove();
  }

  dress(role: Role, image: Image): void {
    if (image === this.worn[role]) return;
    this.worn[role] = image;
    this.band(role);
  }

  async plant(plants: readonly Planted[]): Promise<void> {
    this.canvas.dataset.planted = plants.map((p) => p.name).join();
  }

  show(): void {}

  whereabouts(role: Role | null): { x: number; y: number } | null {
    return role && { x: innerWidth / 2, y: ((ROLES.indexOf(role) + 0.5) / ROLES.length) * innerHeight };
  }

  land(ashore: boolean): void {
    this.heard.onHint(ashore ? 'walk' : 'fly');
  }

  private band(role: Role): void {
    this.engine.setPhotos([...this.worn[role].photos]);
    this.engine.large(this.worn[role].tree, 200, 10);
    this.canvas.getContext('2d')!.drawImage(this.engine.canvas, 0, ROLES.indexOf(role) * 10);
  }
}
