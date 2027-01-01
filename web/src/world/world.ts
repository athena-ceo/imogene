// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// An island on the screen: seen from above, turned in the hand, or walked on. The screen around it says which.
import * as THREE from 'three';
import { Flight } from './flight';
import type { Planted } from '../rooted/garden';
import type { Grove } from './grove';
import { Hands } from './hands';
import { Island } from './island';
import { smooth } from './land';
import type { Isle } from './isle';
import { Ink } from './looks';
import type { Role } from './places';
import { type Image, Skins } from './skins';
import { Stick } from './stick';
import { Walker } from './walk';

const [NEAR, FAR] = [0.12, 900];
const LANDING = 9; // seconds from the sea to the beach
const KNOWS = 14; // metres walked by someone who has understood how
const UPRIGHT = 0.8; // a screen narrower than this for its height is held upright
const TOLD = 12; // seconds in which something is read
const HANDHELD = 600; // the narrow side of a screen held in the hand
const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;
const pause = (): Promise<unknown> => new Promise((done) => setTimeout(done));

/** What a person may not know yet: how to turn the island, how to walk, that things can be touched. */
export type Hint = 'fly' | 'walk' | 'touch' | null;

export type Heard = {
  /** Something was touched, wearing the image of this place. */
  onPick: (role: Role) => void;
  /** One of the plants they bred was touched, of this kind. */
  onPlant: (kind: string) => void;
  /** What the person has to be told now. */
  onHint: (hint: Hint) => void;
  /** The graphics card was taken back: the island has to be opened again. */
  onLost: () => void;
};

export class World {
  readonly renderer: THREE.WebGLRenderer;
  readonly island: Island;
  readonly walker: Walker;
  readonly flight: Flight;
  private grove: Promise<Grove> | null = null; // once there is something to plant
  private planted: Grove | null = null;
  private hands: Hands;
  readonly camera = new THREE.PerspectiveCamera(62, 1, NEAR, FAR);
  private ink = new Ink(NEAR, FAR);
  private looking = new THREE.PerspectiveCamera();
  private path: THREE.CatmullRomCurve3;
  private ahead: THREE.Vector3;
  private gone = new AbortController();
  private stick = new Stick(() => this.stir());
  private ashore = false;
  private hinted: Hint = null;
  private untold = TOLD;
  private arriving = LANDING;
  private ratio = Math.min(devicePixelRatio, 2);
  private clock = { now: 0, time: 0, frames: 0, slow: 0 };
  private frame = 0;
  /** How many pixels of the screen are covered at its right and its foot: what is shown stands clear of them. */
  covers = { right: 0, bottom: 0 };
  private picked: { role: Role; at: THREE.Vector3 } | null = null; // what was touched or shown last, and where

  /** Someone's island in an element of the page, wearing these images. It takes a moment, during which the page goes on. */
  static async open(stage: HTMLElement, worn: Readonly<Record<Role, Image>>, isle: Isle, heard: Heard): Promise<World> {
    const canvas = document.createElement('canvas');
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    // a small screen shows less detail, and what holds it has less memory
    const skins = new Skins(renderer, worn, Math.min(screen.width, screen.height) < HANDHELD ? 512 : 1024);
    await skins.prepare();
    await pause();
    return new World(stage, canvas, renderer, skins, heard, isle);
  }

  private constructor(stage: HTMLElement, canvas: HTMLCanvasElement, renderer: THREE.WebGLRenderer, private skins: Skins, private heard: Heard, { nature, land }: Isle) {
    this.renderer = renderer;
    this.island = new Island(skins, nature, land);
    const { signal } = this.gone;
    addEventListener('resize', this.resize, { signal });
    // a phone takes the graphics card back from a page left for long
    canvas.addEventListener('webglcontextlost', () => heard.onLost(), { signal });
    const { obstacles } = this.island;
    this.hands = new Hands(canvas, {
      onPick: this.pick,
      onDrag: (dx, dy, finger) => (this.ashore ? this.walker.look(dx, dy, finger) : this.flight.drag(dx, dy)),
      onZoom: (times, x, y) => void (this.ashore || this.flight.zoom(times, this.ground(x, y))),
      onStir: this.stir,
    });
    this.walker = new Walker(this.hands, this.stick, land, obstacles);
    this.flight = new Flight(land, calm());
    // from the open sea, wherever the beach is
    const { at } = this.walker;
    const { facing, sites } = land.plan;
    const off = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), facing).add(new THREE.Vector3(at.x, 0, at.z));
    this.path = new THREE.CatmullRomCurve3([off(-92, 30, 60), off(-38, 19, 46), off(-2, 7, 24), off(0, land.eye(at), 0)]);
    this.ahead = new THREE.Vector3(sites.summit.x + 2, 11, sites.summit.z + 6);
    this.resize();
    this.moment(LANDING); // already in its place
    stage.append(canvas, this.stick.element);
    this.clock.now = performance.now();
    this.frame = requestAnimationFrame(this.next);
  }

  /** Let go of everything. */
  close(): void {
    this.stop();
    this.gone.abort();
    this.planted?.close();
    this.hands.leave();
    this.skins.release();
    this.renderer.domElement.remove();
    this.stick.element.remove();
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

  /** The plants that someone bred grow here too. */
  async plant(plants: readonly Planted[]): Promise<void> {
    if (!plants.length && !this.grove) return;
    this.grove ??= import('./grove').then(({ Grove }) => new Grove(this.island, calm()));
    const grove = await this.grove;
    if (this.gone.signal.aborted) return;
    this.planted = grove;
    await grove.show(plants);
  }

  /** From above, go and look at something that wears the image of a place, or come back. */
  show(role: Role | null): void {
    this.flight.show(role && this.island.sight(role));
  }

  /** Go ashore by sea, or at once, or back up. */
  land(ashore: boolean, atOnce = calm()): void {
    if (ashore && !this.ashore) this.arriving = atOnce ? LANDING : 0;
    this.ashore = ashore;
    this.stick.element.hidden = !ashore;
    this.flight.show(null);
    this.camera.clearViewOffset();
  }

  /** Whoever moves does not wait to arrive. */
  private stir = (): void => {
    this.arriving = LANDING;
  };

  // ---- what is seen

  private resize = (): void => {
    const { renderer, ratio, camera } = this;
    renderer.setPixelRatio(ratio);
    renderer.setSize(innerWidth, innerHeight, false);
    this.ink.resize(Math.round(innerWidth * ratio), Math.round(innerHeight * ratio), ratio);
    camera.aspect = innerWidth / innerHeight;
    camera.fov = this.upright ? 74 : 62;
    camera.updateProjectionMatrix();
    this.flight.fit((this.upright ? 150 : 96) * Math.max(1, this.island.land.plan.wide / 72));
    this.island.ratio(ratio);
  };

  private get upright(): boolean {
    return this.camera.aspect < UPRIGHT;
  }

  /** What is behind a place of the screen. */
  private behind(x: number, y: number): THREE.Raycaster {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), this.camera);
    return ray;
  }

  /** Where the island is, about, behind a place of the screen. */
  private ground(x: number, y: number): THREE.Vector3 | null {
    return this.behind(x, y).ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -this.flight.at.y), new THREE.Vector3());
  }

  private pick = (x: number, y: number): void => {
    const hit = this.behind(x, y).intersectObjects([...this.island.wearing, ...(this.planted?.meshes ?? [])], false)[0];
    this.untold = 0;
    const kind = hit?.object.userData.kind as string | undefined;
    if (kind) return this.heard.onPlant(kind);
    const role = hit ? this.island.worn(hit) : 'sky';
    this.picked = hit ? { role, at: hit.point } : null;
    this.heard.onPick(role);
  };

  /** Where on the screen something wears the image of a place: the one that was touched, or the one that is shown. */
  whereabouts(role: Role | null): { x: number; y: number } | null {
    if (!role || role === 'sky') return null;
    if (this.picked?.role !== role) this.picked = { role, at: this.island.sight(role)[1] };
    const at = this.picked.at.clone().project(this.camera);
    return at.z < 1 ? { x: ((at.x + 1) / 2) * innerWidth, y: ((1 - at.y) / 2) * innerHeight } : null;
  }

  private hover(dt: number): void {
    const { camera, looking, flight } = this;
    flight.step(dt, this.hands);
    const still = calm();
    const { right, bottom } = this.covers;
    if (right || bottom) camera.setViewOffset(innerWidth, innerHeight, right / 2, bottom / 2, innerWidth, innerHeight);
    else camera.clearViewOffset();
    camera.position.lerp(flight.eye, still ? 1 : flight.ease(dt));
    looking.position.copy(camera.position);
    looking.lookAt(flight.at);
    camera.quaternion.slerp(looking.quaternion, still ? 1 : flight.ease(dt, 1.5));
  }

  private arrive(dt: number): void {
    const { camera, looking } = this;
    this.arriving += dt;
    const t = Math.min(1, this.arriving / LANDING);
    const facing = camera.quaternion.clone();
    camera.position.copy(this.path.getPoint(smooth(0, 1, t)));
    looking.position.copy(camera.position);
    looking.lookAt(this.ahead);
    camera.quaternion.copy(looking.quaternion).slerp(facing, smooth(0.6, 1, t));
  }

  private get unknown(): Hint {
    if (!this.ashore) return this.flight.held ? null : 'fly';
    if (this.arriving < LANDING * 0.8) return null;
    if (this.walker.walked < KNOWS) return 'walk';
    return this.untold > 0 ? 'touch' : null;
  }

  /** What is seen after so many seconds more. */
  moment(dt: number): void {
    const { camera, walker } = this;
    this.clock.time += dt;
    if (this.ashore) {
      const landing = this.arriving < LANDING;
      walker.step(landing ? 0 : dt, camera);
      if (landing) this.arrive(dt);
    } else this.hover(dt);
    const hint = this.unknown;
    if (hint === 'touch') this.untold -= dt;
    if (hint !== this.hinted) this.heard.onHint((this.hinted = hint));
    this.island.moment(this.clock.time, camera.position);
    this.planted?.moment(this.clock.time);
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
