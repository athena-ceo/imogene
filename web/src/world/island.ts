// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The island: its ground, sea and sky, and what grows on it, each wearing an image of the garden.
import * as THREE from 'three';
import { chance, HALF, type Land, type Obstacle, settle, type Spot, type Wish } from './land';
import { ground, hazy, HAZE, sea, sky, SUN, weather } from './looks';
import type { Nature, Tree } from './nature';
import * as grow from './plants';
import type { Role } from './places';
import type { Image, Skins } from './skins';

const TURN = Math.PI * 2;
type Swaying = { value: number };

/** The wind bends what is thin, more at the top. */
function windy(m: THREE.MeshStandardMaterial, time: Swaying, much: number): THREE.MeshStandardMaterial {
  m.onBeforeCompile = (s) => {
    s.uniforms.wind_time = time;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float wind_time;').replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
{mat4 all=modelMatrix;
#ifdef USE_INSTANCING
 all=modelMatrix*instanceMatrix;
#endif
 vec3 foot=(all*vec4(0.,0.,0.,1.)).xyz;float g=sin(wind_time*1.1+foot.x*.16+foot.z*.11)+.45*sin(wind_time*2.3+foot.x*.5-foot.z*.37);
 transformed.xz+=vec2(.8,.45)*g*${much.toFixed(3)}*max(position.y,0.)*max(position.y,0.);}`,
    );
  };
  return m;
}

export class Island {
  readonly scene = new THREE.Scene();
  readonly obstacles: Obstacle[] = [];
  /** What nothing else may grow on. */
  readonly taken: Obstacle[] = [];
  /** What can be looked at, each knowing the image it wears. */
  readonly wearing: THREE.Object3D[] = [];
  private shaded = 0;
  private wind: Swaying = { value: 0 };
  private times: { value: number }[];
  private moving: { every: number; last: number; draw: (t: number) => void }[] = [];
  private sun: THREE.DirectionalLight;
  private bodies = new Map<string, THREE.Material>();
  private motes: THREE.Points;
  private tint = (): void => {};

  constructor(private skins: Skins, readonly nature: Nature, readonly land: Land) {
    const random = chance(nature.seed);
    const { climate } = nature;
    weather(climate);
    this.sun = new THREE.DirectionalLight(climate.light, climate.power);
    const { scene } = this;
    scene.background = HAZE;

    const floor = ground(land, { sand: skins.skin('sand'), moss: skins.skin('moss'), cliff: skins.skin('cliff') });
    hazy(floor.material as THREE.Material);
    this.wear(floor, 'moss');
    const water = skins.moving('sea', { ticks: 7, stir: 0 }, 512, { rhythm: 'wander', pace: 0.35, reach: 0.25 });
    this.moving.push({ every: 1 / 24, last: 0, draw: water.draw });
    const ocean = sea(land, water.map, climate);
    const heaven = sky(skins.skin('sky', 2 * skins.size).map);
    scene.add(heaven.mesh, ocean.mesh);
    this.wear(ocean.mesh, 'sea');
    this.times = [ocean.time, heaven.time, this.wind];

    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { near: 1, far: 260 });
    this.shade(48);
    this.sun.shadow.intensity = 0.86;
    scene.add(this.sun, this.sun.target, new THREE.HemisphereLight(climate.above, climate.below, climate.fill));

    this.plant(random);
    this.motes = this.drift(random);
  }

  /** How far around the eye there are shadows, in metres. The nearer, the smaller the things that have one. */
  shade(reach: number): void {
    if (reach === this.shaded) return;
    this.shaded = reach;
    const { shadow } = this.sun;
    Object.assign(shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach });
    shadow.camera.updateProjectionMatrix();
    shadow.bias = -0.0000125 * reach;
    shadow.normalBias = 0.0025 * reach;
  }

  // ---- wearing images

  private wear(object: THREE.Object3D, role: Role): void {
    object.userData.role = role;
    this.wearing.push(object);
    this.scene.add(object);
  }

  private body(role: Role, relief: number, wind = 0): THREE.Material {
    const key = `${role} ${relief} ${wind}`;
    let m = this.bodies.get(key);
    if (!m) {
      const cloth = new THREE.MeshStandardMaterial({ ...this.skins.skin(role), bumpScale: relief, roughness: 0.72, side: THREE.DoubleSide });
      const { glow } = this.nature.climate;
      if (glow) Object.assign(cloth, { emissiveMap: cloth.map, emissive: new THREE.Color('#ffffff'), emissiveIntensity: glow });
      m = hazy(wind ? windy(cloth, this.wind, wind) : cloth);
      this.bodies.set(key, m);
    }
    return m;
  }

  /** Skin thin enough for the light to come through. */
  private lit(role: Role): THREE.Material {
    const m = this.body(role, 3.5) as THREE.MeshStandardMaterial;
    Object.assign(m, { emissiveMap: m.map, emissiveIntensity: Math.max(0.3, this.nature.climate.glow) });
    m.emissive.set(this.nature.climate.light);
    return m;
  }

  private stand(geometry: THREE.BufferGeometry, role: Role, spot: Spot, { y = 0, scale = 1, turn = 0, material = this.body(role, 3) }: { y?: number; scale?: number; turn?: number; material?: THREE.Material } = {}): THREE.Mesh {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(spot.x, this.land.height(spot.x, spot.z) + y, spot.z);
    mesh.scale.setScalar(scale);
    mesh.rotation.y = turn;
    mesh.castShadow = mesh.receiveShadow = true;
    this.wear(mesh, role);
    return mesh;
  }

  // ---- what grows

  private plant(random: () => number): void {
    const { land, obstacles, skins, taken } = this;
    const place = (wish: Wish): Spot[] => settle(land, wish, random, taken);
    const between = (a: number, b: number): number => a + (b - a) * random();

    const { planting, landmark, gate: door } = this.nature;

    // something great on the summit, seen from everywhere
    const { gate, facing, sites, coast, paths } = land.plan;
    const { summit, landing, grove, meadow, cove } = sites;
    const seen = facing + between(-0.5, 0.5); // it shows its broad side to whoever lands
    this.great(landmark, summit, seen, random);
    const half = landmark === 'horn' || landmark === 'coral' || landmark === 'bloom' ? 0 : 3;
    for (let i = -half; i <= half; i++) obstacles.push({ x: summit.x + Math.cos(seen) * i * 1.5, z: summit.z - Math.sin(seen) * i * 1.5, r: 2.7 });
    taken.push({ ...summit, r: 10 }, { ...landing, r: 6 });

    // a ribbed gateway above the beach
    const arch = { ribs: () => grow.gateway(7.4, 7.2), tusks: () => grow.tusks(7.8, 6.4), ring: () => grow.ring(5.2) }[door]();
    this.stand(arch, 'stem', gate, { y: door === 'ring' ? 3.4 : -0.5, turn: gate.turn, material: this.body('stem', 2.4) });
    for (const side of [-1, 1]) for (let k = door === 'ring' ? 0 : -2; k <= (door === 'ring' ? 0 : 2); k++) {
        const [s, c] = [Math.sin(facing), Math.cos(facing)];
        obstacles.push({ x: gate.x + side * 3.9 * c + k * 2.2 * s, z: gate.z - side * 3.9 * s + k * 2.2 * c, r: 0.75 });
      }
    taken.push({ x: gate.x, z: gate.z, r: 6 });
    for (const path of paths) for (const { x, z } of path) taken.push({ x, z, r: 1.4 });

    // canopies: the images are seen whole on them, and one of them never stops growing
    const alive = skins.moving('canopy', { ticks: 12, stir: 0.004 }, 384);
    this.moving.push({ every: 1 / 15, last: 0, draw: alive.draw });
    const living = hazy(new THREE.MeshStandardMaterial({ map: alive.map, bumpMap: alive.map, bumpScale: 5, roughness: 0.6, side: THREE.DoubleSide, emissiveMap: alive.map, emissive: '#ffffff', emissiveIntensity: this.nature.climate.glow }));
    const kinds: Record<Tree, typeof grow.parasol> = { ...grow, bloom: (h, w, r) => grow.bloom(h, w * 0.9, r) };
    const trees = (kind: Tree, spots: Spot[], tall: [number, number], wide: [number, number]): void =>
      spots.forEach((s, i) => {
        const [h, w] = [between(...tall) * planting.tall, between(...wide) * planting.tall];
        const role = i % 2 ? 'cap' : 'canopy';
        for (const { part, geometry } of kinds[kind](h, w, random)) {
          if (part === 'stem' || part === 'threads') this.stand(geometry, 'stem', s, { material: this.body('stem', 2) });
          else if (part === 'head') this.stand(geometry, 'head', s, { material: this.body('head', 4) });
          else if (part === 'under') this.stand(geometry, 'underside', s, { material: this.lit('underside') });
          else this.stand(geometry, role, s, { material: role === 'canopy' ? living : this.body('cap', 5) });
        }
        obstacles.push({ ...s, r: w * 0.16 + 0.3 });
      });
    trees(planting.trees[0], place({ many: planting.many[0], low: 1.4, high: 16, steep: 0.55, apart: 3.4, near: { ...grove, r: 19 } }), [6, 12.5], [2.9, 5]);
    trees(planting.trees[1], place({ many: planting.many[1], low: 1.4, high: 24, steep: 0.5, apart: 4.4, from: 14 }), [4.5, 9], [2.2, 4]);

    // coral at the edge of the water, most of it in the cove
    const reefs = (spots: Spot[], from: number, to: number): void =>
      spots.forEach((s, i) => {
        const role = i % 3 === 2 ? 'branch' : 'coral';
        const size = between(from, to);
        this.stand(grow.coral(size, random), role, s, { turn: random() * TURN, material: this.body(role, 1.4) });
        obstacles.push({ ...s, r: size * 0.32 });
      });
    reefs(place({ many: Math.ceil(planting.corals[0] * 0.5), low: -1.7, high: 0.6, steep: 0.7, apart: 1.7, near: { ...cove, r: 15 } }), 1.5 * planting.corals[1], 3.6 * planting.corals[1]);
    reefs(place({ many: Math.ceil(planting.corals[0] * 0.6), low: -1.2, high: 1.5, steep: 0.5, apart: 2.4, near: { x: 0, z: 0, r: coast[1] }, from: coast[0] }), planting.corals[1], 2.4 * planting.corals[1]);

    // cushions, folded by the form of their own image
    const folds = skins.field(skins.wearing('whelk'));
    const bubbles = skins.field(skins.wearing('cushion'));
    place({ many: planting.cushions[0], low: 0.7, high: 16, steep: 0.6, apart: 2.1 }).forEach((s, i) => {
      const [role, form, much]: [Role, typeof folds, number] = i % 2 ? ['whelk', folds, 0.24] : ['cushion', bubbles, 0.4];
      const size = between(0.7, 2) * planting.cushions[1];
      this.stand(grow.cushion(size, form, much), role, s, { y: -size * 0.18, turn: random() * TURN, material: this.body(role, 2) });
      obstacles.push({ ...s, r: size * 1.02 });
    });

    // flowers in the meadow
    place({ many: planting.flowers[0], low: 1.4, high: 14, steep: 0.6, apart: 1.15, near: { ...meadow, r: 20 } }).forEach((s) => {
      const tall = between(1.3, 3.3) * planting.flowers[1];
      for (const { part, geometry } of grow.bloom(tall, between(0.85, 1.5) * planting.flowers[1], random)) {
        const role: Role = part === 'stem' ? 'blade' : part === 'head' ? 'head' : 'petal';
        this.stand(geometry, role, s, { material: this.body(role, part === 'head' ? 4 : 1, 0.012) });
      }
      obstacles.push({ ...s, r: 0.32 });
    });

    // shells left by the tide
    const small = [grow.shell(1, 3.4, 15), grow.shell(1, 3.2, 9), grow.shell(1, 3.6, 21)];
    place({ many: 26, low: 0.1, high: 1.7, steep: 0.35, apart: 0.9, near: { x: 0, z: 0, r: coast[1] + 2 }, from: coast[0] - 2 }).forEach((s, i) => {
      const size = i % 5 ? between(0.18, 0.55) : between(0.9, 1.5);
      const mesh = this.stand(small[i % 3]!, i % 2 ? 'whelk' : 'shell', s, { y: size * 0.25, scale: size, turn: random() * TURN, material: this.body(i % 2 ? 'whelk' : 'shell', 3) });
      mesh.rotation.x = -Math.PI / 2 + between(0.1, 1.1);
      if (size > 0.8) obstacles.push({ ...s, r: size * 0.9 });
    });
    this.grass(random);
  }

  private great(what: Nature['landmark'], at: Spot, turn: number, random: () => number): void {
    const skin = this.body('shell', 6);
    if (what === 'bloom') {
      for (const { part, geometry } of grow.bloom(17, 11, random)) this.stand(geometry, part === 'stem' ? 'blade' : part === 'head' ? 'head' : 'shell', at, { turn, material: part === 'petals' ? this.body('shell', 1) : this.body(part === 'stem' ? 'blade' : 'head', 3) });
      return;
    }
    const [shape, y, roll] = ({
      shell: () => [grow.shell(10, 4.2, 26), 6.5, 2.5], ring: () => [grow.ring(8), 9, 0], knot: () => [grow.knot(9.6), 8.8, 0], horn: () => [grow.horn(26), 0, 0], coral: () => [grow.coral(20, random), 0, 0],
    } as const satisfies Record<string, () => readonly [THREE.BufferGeometry, number, number]>)[what]();
    this.stand(shape, 'shell', at, { y, turn, material: skin }).rotation.z = roll;
  }

  /** Every blade takes its colour from one image laid over the island, which is seen whole only from above. */
  private grass(random: () => number): void {
    const { land } = this;
    const material = hazy(windy(new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide }), this.wind, 0.16));
    const [thick, high] = this.nature.planting.grass;
    const many = Math.round(22000 * thick);
    const mesh = new THREE.InstancedMesh(grow.blade(), material, many);
    const at = new THREE.Matrix4();
    const [p, q, s, up] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3(0, 1, 0)];
    const blades: { x: number; z: number; shade: number }[] = [];
    for (let tries = 0; tries < many * 12 && blades.length < many; tries++) {
      const [x, z] = [(random() * 2 - 1) * land.plan.wide, (random() * 2 - 1) * land.plan.wide];
      const h = land.height(x, z);
      const lush = 0.5 + 0.5 * Math.sin(x * 0.19 + 2 * Math.sin(z * 0.08)) * Math.cos(z * 0.16);
      if (h < land.plan.dry - 0.4 || random() > lush ** 2 || land.slope(x, z) > 0.62) continue;
      const tall = (0.35 + 0.75 * lush * (0.4 + random())) * high;
      at.compose(p.set(x, h - 0.04, z), q.setFromAxisAngle(up, random() * TURN), s.set(0.8 + tall * 0.5, tall, 0.8 + tall * 0.5));
      mesh.setMatrixAt(blades.length, at);
      blades.push({ x: x / 26 - Math.round(x / 52) * 2, z: z / 26 - Math.round(z / 52) * 2, shade: 0.85 + 0.3 * random() });
    }
    mesh.count = blades.length;
    this.tint = () => {
      const colour = this.skins.colours('underside');
      blades.forEach(({ x, z, shade }, i) => mesh.setColorAt(i, colour(x, z).multiplyScalar(shade)));
      mesh.instanceColor!.needsUpdate = true;
    };
    this.tint();
    mesh.receiveShadow = true;
    this.wear(mesh, 'underside');
  }

  /** Seeds in the light. */
  private drift(random: () => number): THREE.Points {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 420 * 3 }, () => random()), 3));
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { time: this.wind, ratio: { value: 1 } },
      vertexShader: `uniform float time,ratio;varying float lit;void main(){vec3 size=vec3(44.,11.,44.),p=position*size+vec3(.7,.16,.4)*time+.6*vec3(sin(time*.5+position.y*40.),sin(time*.7+position.x*50.),cos(time*.4+position.z*40.));
 p=mod(p-cameraPosition+size*.5,size)+cameraPosition-size*.5;vec4 v=viewMatrix*vec4(p,1.);lit=(.5+.5*sin(time*1.3+position.x*90.))*smoothstep(24.,8.,-v.z)*smoothstep(.5,2.,-v.z);gl_PointSize=ratio*42./-v.z;gl_Position=projectionMatrix*v;}`,
      fragmentShader: `varying float lit;void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(1.,.9,.66,smoothstep(.5,.1,r)*lit*.85);}`,
    });
    const points = new THREE.Points(g, m);
    points.frustumCulled = false;
    this.scene.add(points);
    return points;
  }

  ratio(r: number): void {
    (this.motes.material as THREE.ShaderMaterial).uniforms.ratio!.value = r;
  }

  /** Another image for everything of one kind. The land and the plants keep their shape. */
  dress(role: Role, image: Image): void {
    if (image === this.skins.wearing(role)) return;
    this.skins.wear(role, image);
    if (role === 'underside') this.tint();
    for (const m of this.moving) m.last = -1; // what moves is drawn again at once
  }

  /** A place to stand in the air, and one to look at, to see something of a kind. */
  sight(role: Role): [eye: THREE.Vector3, at: THREE.Vector3] {
    const { land } = this;
    const { landing, meadow, summit } = land.plan.sites;
    const spots: Partial<Record<Role, [Spot, number]>> = { moss: [meadow, 24], sand: [landing, 20], cliff: [summit, 40], underside: [meadow, 13] };
    if (role === 'sky' || role === 'sea') return [new THREE.Vector3(landing.x, 9, landing.z), new THREE.Vector3(landing.x - 60, role === 'sky' ? 45 : -6, landing.z + 60)];
    const one = this.wearing.filter((o) => o.userData.role === role && (o as THREE.Mesh).isMesh).map((o) => new THREE.Box3().setFromObject(o));
    const size = (b: THREE.Box3): number => b.getSize(new THREE.Vector3()).length();
    const [spot, far] = spots[role] ?? [];
    const best = one.sort((a, b) => size(b) - size(a))[0]!;
    const at = spot ? new THREE.Vector3(spot.x, land.height(spot.x, spot.z), spot.z) : best.getCenter(new THREE.Vector3());
    const away = far ?? Math.max(4, size(best) * 1.15);
    // from the side of the sea, where nothing higher stands in the way
    const out = new THREE.Vector3(at.x, 0, at.z + 12).normalize();
    const eye = at.clone().addScaledVector(out, away);
    eye.y = Math.max(at.y + away * 0.34, land.height(eye.x, eye.z) + 2.5);
    return [eye, at];
  }

  /** The image worn at a place on something: the ground has three. */
  worn(hit: THREE.Intersection): Role {
    const role = hit.object.userData.role as Role;
    if (role !== 'moss') return role;
    if (this.land.slope(hit.point.x, hit.point.z) > 0.8) return 'cliff';
    return hit.point.y < this.land.plan.dry ? 'sand' : 'moss';
  }

  /** One moment of the island, for someone who is at a place. */
  moment(t: number, eye: THREE.Vector3): void {
    for (const time of this.times) time.value = t;
    // at most one image is drawn again in one moment, the one that has waited longest
    const due = this.moving.filter((m) => t - m.last >= m.every || t < m.last).sort((a, b) => a.last - b.last)[0];
    if (due) {
      due.draw(t);
      due.last = t;
    }
    // the shadow follows, by whole steps of its own grain so that it does not shimmer
    const grain = (2 * this.shaded) / 2048;
    const right = new THREE.Vector3(0, 1, 0).cross(SUN).normalize();
    const over = SUN.clone().cross(right);
    const snap = (axis: THREE.Vector3): THREE.Vector3 => axis.clone().multiplyScalar(Math.round(eye.dot(axis) / grain) * grain);
    this.sun.target.position.copy(snap(right).add(snap(over)).addScaledVector(SUN, eye.dot(SUN)));
    this.sun.position.copy(this.sun.target.position).addScaledVector(SUN, 130);
  }
}
export { HALF };
