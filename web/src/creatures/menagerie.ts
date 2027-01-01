// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The menagerie on the screen: a place, the creatures that live there, and an eye that turns round them or follows one.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { Garden } from '../rooted/garden';
import type { Spot } from '../world/land';
import type { Animal } from './animal';
import { alive } from './flyer';
import type { Born } from './nursery';
import { type Place, Setting, type Somewhere } from './setting';
import type { Named } from './wardrobe';

export type Living = Omit<Born, 'tried'>;
/** A creature to show, known by its key, or a herd of them. */
export type Shown = { key: string; born: Living; skin: Named; many: number; /** Its own corner, of six, when they come one by one. */ corner?: number };
/** Somewhere to look at that does not move, and from how far. */
export type Still = { at: THREE.Vector3; near: number };
/** One of what stays in one place: its kind, or which of the young it is. */
export type Touched = ReturnType<Garden['under']>;
const LEVEL = 1.8; // metres
const WHOLE = 14; // from how far they are all seen
const HANDHELD = 600; // the narrow side of a screen held in the hand
const TAP = 6; // dots a finger may move and still be a tap

export class Menagerie {
  readonly camera: THREE.PerspectiveCamera;
  readonly animals: Animal[] = [];
  readonly place: Place;
  readonly controls: OrbitControls;
  followed: Animal | null = null;
  /** What stays in one place here, if anything does. */
  garden: Garden | null = null;
  private still: Still | null = null;
  /** How many pixels of the screen are covered at its foot: what is shown stands clear of them. */
  covered = 0;
  private shift = 0;
  time = 0;
  private ratio = Math.min(devicePixelRatio, 2);
  private aim = new THREE.Vector3();
  private near = 15;
  private reaching = false;
  private slow = 0;
  private frames = 0;
  private now = 0;
  private frame = 0;
  private gone = new AbortController();
  private kinds = new Map<string, { shown: Shown; animals: Animal[] }>();
  private latest = 0;
  private young = false;

  static async open(stage: HTMLElement, where: Somewhere, wardrobe: readonly Named[], onPick: (a: Animal | null, standing: Touched) => void, onLost = (): void => undefined): Promise<Menagerie> {
    return new Menagerie(stage, await Setting.open(where, wardrobe, Math.min(screen.width, screen.height) < HANDHELD ? 512 : 1024), onPick, onLost);
  }

  private constructor(stage: HTMLElement, private setting: Setting, onPick: (a: Animal | null, standing: Touched) => void, onLost: () => void) {
    const { place } = setting;
    this.place = place;
    this.camera = setting.eye(48);
    this.aim.copy(this.middle);
    const canvas = setting.renderer.domElement;
    stage.append(canvas);
    this.controls = new OrbitControls(this.camera, canvas);
    Object.assign(this.controls, { enableDamping: true, enablePan: false, minDistance: 2, maxDistance: 19, maxPolarAngle: 1.52, minPolarAngle: 0.25, autoRotateSpeed: 0.35, autoRotate: !matchMedia('(prefers-reduced-motion: reduce)').matches });
    this.camera.position.set(4, 5.2, 15).applyAxisAngle(new THREE.Vector3(0, 1, 0), place.facing).add(place.home); // from the sea
    this.controls.target.copy(this.aim);
    this.controls.addEventListener('start', () => (this.reaching = this.controls.autoRotate = false));
    let down: [number, number] = [0, 0];
    canvas.addEventListener('pointerdown', (e) => (down = [e.clientX, e.clientY]));
    canvas.addEventListener('pointerup', (e) => {
      if (Math.hypot(e.clientX - down[0], e.clientY - down[1]) < TAP) {
        const a = this.under(e.clientX, e.clientY);
        onPick(a, a ? null : (this.garden?.under(e.clientX, e.clientY) ?? null));
      }
    });
    addEventListener('resize', this.resize, { signal: this.gone.signal });
    // a phone takes the graphics card back from a page left for long
    canvas.addEventListener('webglcontextlost', onLost, { signal: this.gone.signal });
    this.resize();
  }

  /** The creature seen nearest to a place of the screen. */
  private under(x: number, y: number): Animal | null {
    let best: Animal | null = null;
    let least = 1;
    for (const a of this.animals) {
      const p = a.at.clone().project(this.camera);
      if (p.z > 1) continue;
      const wide = (a.body.size * 0.6 * innerHeight) / (a.at.distanceTo(this.camera.position) * 2 * Math.tan((this.camera.fov * Math.PI) / 360));
      const d = Math.hypot(((p.x + 1) / 2) * innerWidth - x, ((1 - p.y) / 2) * innerHeight - y) / Math.max(wide * 0.85, 26);
      if (d < least) [best, least] = [a, d];
    }
    return best;
  }

  /** `spot` and `home` are from the middle of the place. One born into a herd keeps with it. */
  add({ creature, flesh, way }: Living, skin: Named, spot: Spot, seed: number, range?: Partial<Animal['range']>, home: Spot = { x: 0, z: 0 }, herd: Animal[] = []): Animal {
    const { place } = this;
    this.setting.know(skin);
    const [x, z] = [place.home.x + spot.x, place.home.z + spot.z];
    const a = alive(creature, flesh, way, this.setting.skins, skin.id, place, this.animals, herd, [x, place.ground(x, z), z], seed * 2.4, seed);
    Object.assign(a.range, range);
    a.home.set(home.x, 0, home.z).add(place.home);
    herd.push(a);
    this.animals.push(a);
    place.scene.add(a.group);
    return a;
  }

  /** Another image for some of them, at once. */
  wear(who: readonly Animal[], skin: Named): void {
    this.setting.know(skin);
    const before = new Set(who.map((a) => a.wearing));
    for (const a of who) a.wear(skin.id);
    for (const id of before) if (this.animals.every((a) => a.wearing !== id)) this.setting.skins.shed(id);
  }

  /** Have these creatures there and no others. Those that stay go on with what they were doing. Young ones keep each to
   * its own corner, so that they can be compared. */
  async show(list: readonly Shown[], young: boolean): Promise<void> {
    const mine = ++this.latest;
    for (const s of list) this.setting.know(s.skin);
    await this.setting.skins.prepare();
    if (mine !== this.latest || this.gone.signal.aborted) return;
    if (young !== this.young) {
      this.clear();
      this.kinds.clear();
      this.young = young;
    }
    for (const [key, { animals }] of this.kinds)
      if (!list.some((s) => s.key === key)) {
        for (const a of animals) this.remove(a);
        this.kinds.delete(key);
      }
    list.forEach((shown, i) => {
      const known = this.kinds.get(shown.key);
      if (known) {
        if (known.shown.skin !== shown.skin) this.wear(known.animals, shown.skin);
        known.shown = shown;
        return;
      }
      const a = (shown.corner === undefined ? i / list.length : shown.corner / 6) * Math.PI * 2 + 0.5;
      const { room } = this.place;
      const far = (young ? 4.6 : 3 + (i % 2) * 3.6) * room;
      const spot = { x: Math.cos(a) * far, z: Math.sin(a) * far };
      const animals: Animal[] = [];
      for (let n = 0; n < shown.many; n++) {
        const gap = Math.max(1.1, (animals[0]?.body.size ?? 0) * 0.9);
        this.add(shown.born, shown.skin, { x: spot.x + (n % 3) * gap, z: spot.z + Math.floor(n / 3) * gap }, i + 1 + n * 20, young ? { far: 1.4 } : { far: 6.5 * room }, young ? spot : undefined, animals);
      }
      this.kinds.set(shown.key, { shown, animals });
    });
  }

  /** What one looks at when nobody is followed. */
  private get middle(): THREE.Vector3 {
    return this.place.home.clone().setY(this.place.home.y + (this.place.level ?? LEVEL));
  }

  private get whole(): number {
    return WHOLE * Math.sqrt(this.place.room);
  }

  /** Follow the creature of a key, if it is there, or look at something that stays where it is. */
  look(key: string | null, still: Still | null = null): void {
    const a = (key !== null && this.kinds.get(key)?.animals[0]) || null;
    if (a !== this.followed || still !== this.still || (!a && !still && this.near !== this.whole)) this.follow(a, still);
  }

  /** Where the one that is looked at is on the screen, if it is in sight. */
  whereabouts(): { x: number; y: number } | null {
    const at = (this.followed ?? this.still)?.at.clone().project(this.camera);
    return at && at.z < 1 ? { x: ((at.x + 1) / 2) * innerWidth, y: ((1 - at.y) / 2) * innerHeight } : null;
  }

  /** The key of a creature. */
  keyOf(a: Animal | null): string | null {
    return (a && [...this.kinds].find(([, k]) => k.animals.includes(a))?.[0]) ?? null;
  }

  /** Let go of everything. */
  close(): void {
    cancelAnimationFrame(this.frame);
    this.gone.abort();
    this.garden?.close();
    this.clear();
    this.controls.dispose();
    this.setting.close();
  }

  remove(a: Animal): void {
    this.animals.splice(this.animals.indexOf(a), 1);
    a.close();
    if (this.followed === a) this.followed = null;
  }

  clear(): void {
    for (const a of this.animals.splice(0)) a.close();
    this.followed = null;
  }

  follow(a: Animal | null, still: Still | null = null): void {
    this.followed = a;
    this.still = still;
    this.near = a ? Math.max(3.2, a.body.size * 1.75) : (still?.near ?? this.whole);
    this.reaching = true;
  }

  private resize = (): void => {
    this.setting.resize(innerWidth, innerHeight, this.ratio);
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.fov = this.camera.aspect < 0.8 ? 66 : 48;
    this.camera.updateProjectionMatrix();
  };

  moment(dt: number, draw = true): void {
    this.time += dt;
    this.place.moment(this.time, this.controls.target);
    for (const a of this.animals) a.moment(dt);
    this.garden?.moment(dt);
    if (!draw) return;
    const { camera, controls } = this;
    const at = (this.followed ?? this.still)?.at;
    if (at) this.aim.copy(at);
    else this.aim.copy(this.middle);
    const step = this.aim.clone().sub(controls.target).multiplyScalar(1 - Math.exp(-dt * 3));
    controls.target.add(step);
    camera.position.add(step);
    if (this.reaching) {
      const way = camera.position.clone().sub(controls.target);
      const long = way.length();
      way.setLength(long + (this.near - long) * (1 - Math.exp(-dt * 2.5)));
      camera.position.copy(controls.target).add(way);
      if (Math.abs(this.near - long) < 0.05) this.reaching = false;
    }
    controls.update(dt);
    this.shift += (this.covered / 2 - this.shift) * (1 - Math.exp(-dt * 4));
    camera.setViewOffset(innerWidth, innerHeight, 0, this.shift, innerWidth, innerHeight);
    camera.position.y = Math.max(camera.position.y, this.place.ground(camera.position.x, camera.position.z) + 0.4, this.place.far > 100 ? 0.5 : -9);
    this.setting.draw(camera);
  }

  start(): void {
    const next = (now: number): void => {
      const gap = now - this.now;
      this.now = now;
      this.frame = requestAnimationFrame(next);
      if (document.visibilityState !== 'visible') return;
      // a slower machine draws fewer dots rather than fewer moments
      this.slow = this.slow * 0.96 + Math.min(gap, 100) * 0.04;
      if (++this.frames % 90 === 0 && this.slow > 21 && this.ratio > 0.75) {
        this.ratio = Math.max(0.75, this.ratio * 0.82);
        this.resize();
      }
      this.moment(Math.min(0.05, Math.max(0, gap) / 1000));
    };
    this.frame = requestAnimationFrame(next);
  }

  get speed(): number {
    return 1000 / this.slow;
  }
}
