// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// An island on the screen: seen from above, turning slowly, or walked on. The screen around it says which.
import * as THREE from 'three';
import { Island } from './island';
import { smooth } from './land';
import { Ink } from './looks';
import type { Role } from './places';
import { type Image, Skins } from './skins';
import { Walker } from './walk';

const [NEAR, FAR] = [0.12, 900];
const LANDING = 9; // seconds from the sea to the beach
const KNOWS = 14; // metres walked by someone who has understood how
const HANDHELD = 600; // the narrow side of a screen held in the hand
const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;
const pause = (): Promise<unknown> => new Promise((done) => setTimeout(done));

export type Heard = {
  /** Something was touched, wearing the image of this place. */
  onPick: (role: Role) => void;
  /** Whether the person has to be told how to walk. */
  onHint: (shown: boolean) => void;
  /** The graphics card was taken back: the island has to be opened again. */
  onLost: () => void;
};

export class World {
  readonly renderer: THREE.WebGLRenderer;
  readonly island: Island;
  readonly walker: Walker;
  readonly camera = new THREE.PerspectiveCamera(62, 1, NEAR, FAR);
  private ink = new Ink(NEAR, FAR);
  private looking = new THREE.PerspectiveCamera();
  private path: THREE.CatmullRomCurve3;
  private sight: ReturnType<Island['sight']> | null = null;
  private gone = new AbortController();
  private thumb = Object.assign(document.createElement('i'), { className: 'thumb', hidden: true });
  private ashore = false;
  private hinted = false;
  private arriving = LANDING;
  private ratio = Math.min(devicePixelRatio, 2);
  private clock = { now: 0, time: 0, frames: 0, slow: 0 };
  private frame = 0;
  /** Whether a card covers part of the screen: what is shown then stands clear of it. */
  aside = false;

  /** An island in an element of the page, wearing these images. It takes a moment, during which the page goes on. */
  static async open(stage: HTMLElement, worn: Readonly<Record<Role, Image>>, heard: Heard): Promise<World> {
    const canvas = document.createElement('canvas');
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    // a small screen shows less detail, and what holds it has less memory
    const skins = new Skins(renderer, worn, Math.min(screen.width, screen.height) < HANDHELD ? 512 : 1024);
    await skins.prepare();
    await pause();
    return new World(stage, canvas, renderer, skins, heard);
  }

  private constructor(stage: HTMLElement, canvas: HTMLCanvasElement, renderer: THREE.WebGLRenderer, private skins: Skins, private heard: Heard) {
    this.renderer = renderer;
    this.island = new Island(skins);
    const { signal } = this.gone;
    addEventListener('resize', this.resize, { signal });
    // a phone takes the graphics card back from a page left for long
    canvas.addEventListener('webglcontextlost', () => heard.onLost(), { signal });
    this.walker = new Walker(canvas, this.island.land, this.island.obstacles, this.pick, () => {
      this.arriving = Math.max(this.arriving, LANDING);
    });
    const { at } = this.walker;
    this.path = new THREE.CatmullRomCurve3([new THREE.Vector3(-88, 30, 118), new THREE.Vector3(-34, 19, 104), new THREE.Vector3(2, 7, 82), new THREE.Vector3(at.x, this.island.land.eye(at), at.z)]);
    this.resize();
    this.moment(LANDING); // already in its place
    stage.append(canvas, this.thumb);
    this.clock.now = performance.now();
    this.frame = requestAnimationFrame(this.next);
  }

  /** Let go of everything. */
  close(): void {
    this.stop();
    this.gone.abort();
    this.walker.leave();
    this.skins.release();
    this.renderer.domElement.remove();
    this.thumb.remove();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }

  /** Hold this moment. */
  stop(): void {
    cancelAnimationFrame(this.frame);
  }

  dress(role: Role, image: Image): void {
    this.island.dress(role, image);
  }

  /** From above, go and look at something that wears the image of a place, or come back. */
  show(role: Role | null): void {
    this.sight = role && this.island.sight(role);
  }

  /** Go ashore by sea, or at once, or back up. */
  land(ashore: boolean, atOnce = calm()): void {
    if (ashore && !this.ashore) this.arriving = atOnce ? LANDING : 0;
    this.ashore = this.walker.awake = ashore;
    this.sight = null;
    this.camera.clearViewOffset();
  }

  // ---- what is seen

  private resize = (): void => {
    const { renderer, ratio, camera } = this;
    renderer.setPixelRatio(ratio);
    renderer.setSize(innerWidth, innerHeight, false);
    this.ink.resize(Math.round(innerWidth * ratio), Math.round(innerHeight * ratio), ratio);
    camera.aspect = innerWidth / innerHeight;
    camera.fov = this.upright ? 74 : 62;
    camera.updateProjectionMatrix();
    this.island.ratio(ratio);
  };

  private get upright(): boolean {
    return this.camera.aspect < 0.8;
  }

  private pick = (x: number, y: number): void => {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), this.camera);
    const hit = ray.intersectObjects(this.island.wearing, false)[0];
    this.heard.onPick(hit ? this.island.worn(hit) : 'sky');
  };

  private hover(dt: number): void {
    const { camera, looking, upright } = this;
    const turn = 0.62 + this.clock.time * 0.03;
    const far = upright ? 140 : 90;
    const still = calm();
    const [eye, at] = this.sight ?? [new THREE.Vector3(Math.sin(turn) * far, far * 0.42, Math.cos(turn) * far), new THREE.Vector3(0, 7, 0)];
    if (this.aside) camera.setViewOffset(innerWidth, innerHeight, upright ? 0 : 200, upright ? innerHeight * 0.27 : 0, innerWidth, innerHeight);
    else camera.clearViewOffset();
    camera.position.lerp(eye, still ? 1 : 1 - Math.exp(-dt * 2.2));
    looking.position.copy(camera.position);
    looking.lookAt(at);
    camera.quaternion.slerp(looking.quaternion, still ? 1 : 1 - Math.exp(-dt * 3.4));
  }

  private arrive(dt: number): void {
    const { camera, looking } = this;
    this.arriving += dt;
    const t = Math.min(1, this.arriving / LANDING);
    const facing = camera.quaternion.clone();
    camera.position.copy(this.path.getPoint(smooth(0, 1, t)));
    looking.position.copy(camera.position);
    looking.lookAt(-6, 11, -10);
    camera.quaternion.copy(looking.quaternion).slerp(facing, smooth(0.6, 1, t));
  }

  /** What is seen after so many seconds more. */
  moment(dt: number): void {
    const { camera, walker, thumb } = this;
    this.clock.time += dt;
    if (this.ashore) {
      const landing = this.arriving < LANDING;
      walker.step(landing ? 0 : dt, camera);
      if (landing) this.arrive(dt);
    } else this.hover(dt);
    const hint = this.ashore && this.arriving >= LANDING * 0.8 && walker.walked < KNOWS;
    if (hint !== this.hinted) this.heard.onHint((this.hinted = hint));
    const t = walker.thumb;
    thumb.hidden = !t;
    if (t) thumb.style.transform = `translate(${t.from[0]}px,${t.from[1]}px)`;
    this.island.moment(this.clock.time, camera.position);
    this.ink.draw(this.renderer, this.island.scene, camera);
  }

  private next = (now: number): void => {
    const { clock } = this;
    // a slower machine draws fewer dots rather than fewer moments
    if (document.visibilityState === 'visible') {
      clock.slow = clock.slow * 0.96 + (now - clock.now) * 0.04;
      if (++clock.frames % 90 === 0 && clock.slow > 21 && this.ratio > 0.75) {
        this.ratio = Math.max(0.75, this.ratio * 0.82);
        this.resize();
      }
    }
    // the first frame may have begun before the island was ready
    const dt = Math.min(0.05, Math.max(0, now - clock.now) / 1000);
    clock.now = now;
    this.frame = requestAnimationFrame(this.next);
    this.moment(dt);
  };
}
