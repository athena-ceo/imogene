// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Under the sea, as somewhere creatures live: a seabed of sand, the light that the waves gather on it, and water that hides what is far.
import * as THREE from 'three';
import { type Obstacle, chance } from '../world/land';
import type { Place, Somewhere } from './setting';

const WATER = '#1b6f80';
const [CLEAR, HIDDEN] = [7, 34]; // metres from which the water begins to hide things, and where nothing is left to see
const WIDE = 90; // metres of seabed that are drawn finely, before they are stretched beyond what can be seen
const DUNES = 16; // metres around the middle where the sand isn't flat
const LIT = 11; // metres around the middle where things throw a shadow
const DRIFTING = 300; // specks in the water

const ground = (x: number, z: number): number => 0.1 * Math.sin(x * 0.7 + Math.sin(z * 0.4)) * Math.sin(z * 0.6) * Math.max(0, 1 - Math.hypot(x, z) / DUNES);
const stretched = (v: number): number => (Math.abs(v) < 25 ? v : v + (Math.sign(v) * (Math.abs(v) - 25) ** 2) / 2); // past what the eye sees, or it would end in a line

/** Sand, and the net of light that waves throw on it. */
function sand(time: { value: number }): THREE.Material {
  const m = new THREE.MeshStandardMaterial({ color: '#c9b78c', roughness: 1 });
  m.onBeforeCompile = (s) => {
    s.uniforms.t = time;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 at_p;').replace('#include <begin_vertex>', '#include <begin_vertex>\nat_p = position.xz;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec2 at_p;
uniform float t;
float net(vec2 p) {
  vec2 i = p;
  float c = 0.;
  for (int n = 0; n < 3; n++) {
    float k = t * (.5 - .14 * float(n));
    i = p + vec2(cos(k - i.x) + sin(k + i.y), sin(k - i.y) + cos(k + i.x));
    c += 1. / length(vec2(p.x / (sin(i.x + k) * 200.), p.y / (cos(i.y + k) * 200.)));
  }
  return pow(clamp(1.17 - pow(c / 600., 1.4), 0., 1.), 8.);
}`,
      )
      .replace('#include <map_fragment>', 'vec2 q = mod(at_p * 1.4, 6.2831) - 250.;\ndiffuseColor.rgb *= .86 + .5 * net(q) + .05 * sin(at_p.x * 9. + sin(at_p.y * 3.) * 2.);');
  };
  return m;
}

function seabed(time: { value: number }): THREE.Mesh {
  const g = new THREE.PlaneGeometry(WIDE, WIDE, WIDE * 2, WIDE * 2).rotateX(-Math.PI / 2);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const [x, z] = [p.getX(i), p.getZ(i)];
    p.setXYZ(i, stretched(x), ground(x, z), stretched(z));
  }
  g.computeVertexNormals();
  const floor = new THREE.Mesh(g, sand(time));
  floor.receiveShadow = true;
  return floor;
}

function specks(): THREE.Points {
  const c = chance(3);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: DRIFTING * 3 }, (_, i) => (i % 3 === 1 ? c() * 7 : (c() - 0.5) * 24)), 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ color: '#d8f5ea', size: 0.022, transparent: true, opacity: 0.55, depthWrite: false }));
}

class Waters implements Place {
  readonly scene = new THREE.Scene();
  readonly home = new THREE.Vector3();
  readonly facing = 0;
  readonly far = 170; // well past what the water hides, or the seabed would end in a line
  readonly room = 1.45;
  readonly obstacles: Obstacle[] = []; // the garden sets them
  readonly ground = ground;
  private clock = { value: 0 };

  constructor() {
    const { scene } = this;
    scene.background = new THREE.Color(WATER);
    scene.fog = new THREE.Fog(WATER, CLEAR, HIDDEN);
    const sun = new THREE.DirectionalLight('#e9fff4', 2.7);
    sun.position.set(4, 14, 5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -LIT, right: LIT, top: LIT, bottom: -LIT });
    scene.add(sun, new THREE.HemisphereLight('#a8ecec', '#3f7a78', 1.7), seabed(this.clock), specks());
  }

  dry = (): boolean => true; // nobody here minds the water
  dressed = (): void => undefined; // its own fog does what water does
  ratio = (): void => undefined;
  moment = (time: number): void => void (this.clock.value = time);
}

export const waters: Somewhere = { worn: {}, made: () => new Waters() };
