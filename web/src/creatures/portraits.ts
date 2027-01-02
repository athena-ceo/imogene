// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Portraits of creatures, and of what stays in one place, taken one after the other.
import * as THREE from 'three';
import { alive } from './flyer';
import type { Living } from './menagerie';
import { type Planted, type Soil, shaped } from '../rooted/garden';
import { thin } from '../world/looks';
import { Setting, type Somewhere } from './setting';
import type { Named } from './wardrobe';

export type Sitter = { key: string; born: Living; skin: Named };
const DOTS = 400;
/** The island itself, seen from the air: its key, how far from, and its dots. */
export const LAND = 'land';
const [HIGH, WIDE] = [250, 1200];
const TIGHT = 0.86; // of the distance from which all of it would fit in a circle
const BESIDE = 0.75; // radians between where it goes and where it is seen from
const ABOVE = { ground: 0.42, air: 0.85 }; // how far it is looked down at: a wing is best seen from above
const ANGLE = 36;
const NEAREST = 0.6; // metres
const GROWN = 10; // seconds after which what stands somewhere has risen from the ground

/** Taken in a place that is already there, which is `DOTS` across for as long as it takes. */
export function portrait(setting: Setting, { born, skin }: Sitter): Promise<string | null> {
  const { place, skins, renderer } = setting;
  setting.resize(DOTS, DOTS, 1);
  const camera = setting.eye(ANGLE);
  const a = alive(born.creature, born.flesh, born.way, skins, skin.id, place, [], [], place.home.toArray(), 0, 1);
  place.scene.add(a.group);
  a.settle();
  const from = a.going.clone().setY(0).normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), BESIDE);
  const { center, radius } = new THREE.Box3().setFromArray([...a.life.at]).getBoundingSphere(new THREE.Sphere());
  stepBack(camera, center, radius, from.setY(a.body.wings.length ? ABOVE.air : ABOVE.ground));
  place.moment(0, a.at);
  setting.draw(camera);
  const taken = picture(renderer, 0.9);
  a.close();
  return taken;
}

/** As far from something as shows all of it. */
function stepBack(camera: THREE.PerspectiveCamera, center: THREE.Vector3, radius: number, way: THREE.Vector3): void {
  camera.position.copy(center).addScaledVector(way.normalize(), Math.max((radius * TIGHT) / Math.sin((ANGLE * Math.PI) / 360), NEAREST));
  camera.lookAt(center);
}

/** What was just drawn, by its address in the page. */
const picture = async ({ domElement }: THREE.WebGLRenderer, quality: number): Promise<string | null> => {
  const blob = await new Promise<Blob | null>((done) => domElement.toBlob(done, 'image/jpeg', quality));
  return blob && URL.createObjectURL(blob);
};

/** The same, of what stands in a garden. */
export async function likenesses(where: Somewhere, soil: Soil, sitters: readonly Planted[], taken: (name: string, url: string) => void, gone: AbortSignal): Promise<void> {
  const setting = await Setting.open(where, [], 512);
  const { place, renderer } = setting;
  try {
    setting.resize(DOTS, DOTS, 1);
    const camera = setting.eye(ANGLE);
    for (const { name, genes } of sitters) {
      const body = shaped(await soil.grown(genes, true));
      if (gone.aborted) return body.dispose();
      const stand = soil.stand(genes, body, 0);
      stand.moment(GROWN);
      const { mesh } = stand;
      mesh.position.set(0, place.ground(0, 0), 0).add(place.home);
      mesh.scale.setScalar(soil.size);
      mesh.rotation.y = 0.4;
      place.scene.add(mesh);
      const { center, radius } = body.boundingBox!.getBoundingSphere(new THREE.Sphere());
      center.multiplyScalar(soil.size).add(mesh.position);
      stepBack(camera, center, radius * soil.size, new THREE.Vector3(0.5, 0.32, 0.8));
      place.moment(0, center);
      setting.draw(camera);
      const url = await picture(renderer, 0.9);
      stand.close();
      body.dispose();
      if (url) taken(name, url);
    }
  } finally {
    setting.close();
  }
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
      const url = await picture(renderer, 0.88);
      if (url) taken(LAND, url);
    }
  } finally {
    thin(1);
    setting.close();
  }
}
