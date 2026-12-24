// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// A sketch to judge: one person's garden as an island to walk around alone.
import * as THREE from 'three';
import { pretty } from '../formula';
import { Island } from './island';
import { smooth } from './land';
import { Ink } from './looks';
import { GARDEN, type Role, Skins } from './skins';
import { Walker } from './walk';

const find = <T extends HTMLElement>(s: string): T => document.querySelector<T>(s)!;
const [NEAR, FAR] = [0.12, 900];
const LANDING = 9; // seconds from the sea to the beach
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

async function open(): Promise<void> {
  await new Promise((r) => setTimeout(r, 60)); // the first words are painted before the work starts
  const began = performance.now();
  const renderer = new THREE.WebGLRenderer({ canvas: find<HTMLCanvasElement>('#view'), antialias: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const skins = new Skins(renderer);
  const island = new Island(skins);
  const camera = new THREE.PerspectiveCamera(62, 1, NEAR, FAR);
  const ink = new Ink(NEAR, FAR);

  let ratio = Math.min(devicePixelRatio, 2);
  const resize = (): void => {
    renderer.setPixelRatio(ratio);
    renderer.setSize(innerWidth, innerHeight, false);
    ink.resize(Math.round(innerWidth * ratio), Math.round(innerHeight * ratio), ratio);
    camera.aspect = innerWidth / innerHeight;
    camera.fov = camera.aspect < 0.8 ? 74 : 62;
    camera.updateProjectionMatrix();
    island.ratio(ratio);
  };
  addEventListener('resize', resize);
  resize();

  // ---- the image something grew from
  const card = find<HTMLDialogElement>('#card');
  const show = (role: Role): void => {
    const { name, formula } = GARDEN[role];
    skins.portrait(role, find<HTMLCanvasElement>('#card canvas'));
    find('#card h2').textContent = name;
    find('#card pre').textContent = pretty(formula, 44);
    if (!card.open) card.show();
  };
  find('#card button').onclick = () => card.close();
  addEventListener('keydown', (e) => { if (e.key === 'Escape') card.close(); });
  const ray = new THREE.Raycaster();
  const pick = (x: number, y: number): void => {
    ray.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera);
    const hit = ray.intersectObjects(island.wearing, false)[0];
    show(hit ? island.worn(hit) : 'sky');
  };

  // ---- arriving by sea
  let arriving = calm ? LANDING : 0;
  const hint = find('#hint');
  const walker = new Walker(renderer.domElement, island.land, island.obstacles, pick, () => {
    arriving = Math.max(arriving, LANDING);
  });
  const [home, sight] = [new THREE.Vector3(), new THREE.Quaternion()];
  const path = new THREE.CatmullRomCurve3([new THREE.Vector3(-88, 30, 118), new THREE.Vector3(-34, 19, 104), new THREE.Vector3(2, 7, 82), new THREE.Vector3(walker.at.x, island.land.eye(walker.at), walker.at.z)]);
  const looking = new THREE.PerspectiveCamera();
  const arrive = (dt: number): void => {
    arriving += dt;
    const t = Math.min(1, arriving / LANDING);
    const eased = t * t * (3 - 2 * t);
    home.copy(camera.position);
    sight.copy(camera.quaternion);
    camera.position.copy(path.getPoint(eased));
    looking.position.copy(camera.position);
    looking.lookAt(-6, 11, -10);
    camera.quaternion.copy(looking.quaternion).slerp(sight, smooth(0.6, 1, t));
  };

  // ---- each moment
  const clock = { now: performance.now(), time: 0, frames: 0, slow: 0 };
  const thumb = find('#thumb');
  const moment = (dt: number): void => {
    clock.time += dt;
    walker.step(arriving < LANDING ? 0 : dt, camera);
    if (arriving < LANDING) arrive(dt);
    hint.classList.toggle('gone', arriving < LANDING * 0.8 || walker.walked > 14);
    const t = walker.thumb;
    thumb.hidden = !t;
    if (t) thumb.style.transform = `translate(${t.from[0]}px,${t.from[1]}px)`;
    island.moment(clock.time, camera.position);
    ink.draw(renderer, island.scene, camera);
  };
  const frame = (now: number): void => {
    const dt = Math.min(0.05, (now - clock.now) / 1000);
    // a slower machine draws fewer dots rather than fewer moments
    if (document.visibilityState === 'visible') {
      clock.slow = clock.slow * 0.96 + (now - clock.now) * 0.04;
      if (++clock.frames % 90 === 0 && clock.slow > 21 && ratio > 0.75) {
        ratio = Math.max(0.75, ratio * 0.82);
        resize();
      }
    }
    clock.now = now;
    moment(dt);
    if (!stopped) requestAnimationFrame(frame);
  };
  let stopped = false;
  moment(0);
  find('#wait').classList.add('gone');
  Object.assign(window, {
    island: {
      opened: performance.now() - began, renderer, island, walker, camera, show, moment, skins,
      ratio: () => ratio,
      land: () => { arriving = LANDING; },
      stop: () => { stopped = true; },
    },
  });
  clock.now = performance.now();
  requestAnimationFrame(frame);
}

open().catch((e: unknown) => {
  console.error(e);
  find('#wait').textContent = 'This browser could not draw the island. It needs WebGL 2 and a graphics card.';
});
