// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The skin of a body with its eyes, at each fineness it is drawn with, as lists for the graphics card. It takes long, so it is
// made away from the page (body.worker.ts), where nothing draws.
import * as THREE from 'three';
import { ball, sockets } from '../../creatures/animal';
import { flesh } from '../../creatures/flesh';
import type { Body } from '../../creatures/growth';

/** How fine a skin is, and from how many times its own length away the next one will do. */
export const LEVELS = [{ fine: 64, eye: 16, until: 9 }, { fine: 26, eye: 8, until: 32 }, { fine: 12, eye: 4, until: Infinity }];
/** For each point: where it is, which way it faces, the four rings it follows and how much, and where it is on the ball of an
 * eye, if it is of one. */
export const LISTS = { position: 3, normal: 3, ring: 4, share: 4, eye: 4 } as const;
export type Hide = Record<keyof typeof LISTS, Float32Array> & { index: Uint32Array };

export const hides = (body: Body): Hide[] => LEVELS.map(({ fine, eye }) => hide(body, fine, eye));
/** The lists themselves, which are handed over rather than copied. */
export const heavy = (all: readonly Hide[]): ArrayBuffer[] => all.flatMap((h) => Object.values(h).map((list) => list.buffer as ArrayBuffer));

function hide(body: Body, fine: number, round: number): Hide {
  const { position, index, rings, weights } = flesh(body, fine);
  const eyes = sockets(body);
  const eyeball = ball(round);
  const [looks, corners] = [eyeball.getAttribute('position'), eyeball.index!.array]; // `looks`: where each point of an eye is on its ball
  const [first, many] = [position.length / 3, position.length / 3 + eyes.length * looks.count];
  const h = { position: new Float32Array(many * 3), ring: new Float32Array(many * 4), share: new Float32Array(many * 4), eye: new Float32Array(many * 4), index: new Uint32Array(index.length + eyes.length * corners.length) };
  h.position.set(position);
  h.ring.set(rings);
  h.share.set(weights);
  h.index.set(index);
  const p = new THREE.Vector3();
  eyes.forEach(({ ring, home }, e) => {
    const from = first + e * looks.count;
    corners.forEach((v, k) => (h.index[index.length + e * corners.length + k] = v + from));
    for (let k = 0; k < looks.count; k++) {
      p.fromBufferAttribute(looks, k);
      h.eye.set([p.x, p.y, p.z, 1], (from + k) * 4);
      p.applyMatrix4(home).toArray(h.position, (from + k) * 3);
      h.ring[(from + k) * 4] = ring;
      h.share[(from + k) * 4] = 1;
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(h.position, 3));
  g.setIndex(new THREE.BufferAttribute(h.index, 1));
  g.computeVertexNormals();
  return { ...h, normal: g.getAttribute('normal').array as Float32Array };
}
