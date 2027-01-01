// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Portraits of creatures, taken on the beach where they live, one after the other.
import * as THREE from 'three';
import { Animal } from './animal';
import type { Living } from './menagerie';
import { thin } from '../world/looks';
import { Setting, type Somewhere } from './setting';
import type { Named } from './wardrobe';

export type Sitter = { key: string; born: Living; skin: Named };
const DOTS = 400;
/** The island itself, seen from the air: its key, how far from, and its dots. */
export const LAND = 'land';
const [HIGH, WIDE] = [250, 1200];
const SETTLING = 2; // seconds on its feet before it is taken
const TIGHT = 0.86; // of the distance from which all of it would fit in a circle
const BESIDE = 0.75; // radians between where it goes and where it is seen from
const ANGLE = 36;

/** Taken in a place that is already there, which is `DOTS` across for as long as it takes. */
export function portrait(setting: Setting, { born, skin }: Sitter): Promise<string | null> {
  const { place, skins, renderer } = setting;
  setting.resize(DOTS, DOTS, 1);
  const camera = setting.eye(ANGLE);
  const a = new Animal(born.creature, born.flesh, born.way, skins, skin.id, place, [], [], place.home.toArray(), 0, 1);
  place.scene.add(a.group);
  a.life.drive = 0; // one with many arms opens them for it
  for (let t = 0; t < SETTLING; t += 0.05) a.moment(0.05);
  const from = a.going.clone().setY(0).normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), BESIDE);
  const { center, radius } = new THREE.Box3().setFromArray([...a.life.at]).getBoundingSphere(new THREE.Sphere());
  camera.position.copy(center).addScaledVector(from.setY(0.42).normalize(), (radius * TIGHT) / Math.sin((ANGLE * Math.PI) / 360));
  camera.lookAt(center);
  place.moment(0, a.at);
  setting.draw(camera);
  const taken = new Promise<Blob | null>((done) => renderer.domElement.toBlob(done, 'image/jpeg', 0.9));
  a.close();
  return taken.then((blob) => blob && URL.createObjectURL(blob));
}

/** Taken somewhere. `taken` is told of each portrait as it comes, by its address in the page. */
export async function portraits(where: Somewhere, sitters: readonly Sitter[], taken: (key: string, url: string) => void, gone: AbortSignal, land = false): Promise<void> {
  const setting = await Setting.open(where, sitters.map((s) => s.skin), 512);
  const { place, renderer } = setting;
  try {
    for (const sitter of sitters) {
      if (gone.aborted) return;
      const url = await portrait(setting, sitter);
      if (url) taken(sitter.key, url);
    }
    if (land && !gone.aborted) {
      setting.resize(WIDE, WIDE, 1);
      const camera = setting.eye(ANGLE);
      camera.position.setFromSphericalCoords(HIGH, 0.98, place.facing + 0.5);
      camera.lookAt(0, -2, 0);
      thin(0.45);
      place.moment(0, new THREE.Vector3());
      setting.draw(camera);
      const blob = await new Promise<Blob | null>((done) => renderer.domElement.toBlob(done, 'image/jpeg', 0.88));
      if (blob) taken(LAND, URL.createObjectURL(blob));
    }
  } finally {
    thin(1);
    setting.close();
  }
}
