// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Every animal in sight, drawn a kind of body at a time: the graphics card itself bends each one as it walks, grazes,
// strikes or falls, so that their number costs little. Those further away have a coarser skin.
import * as THREE from 'three';
import { ball, LAID, sockets } from '../../creatures/animal';
import { drawn, IRIS, PEN } from '../../creatures/drawn';
import { flesh } from '../../creatures/flesh';
import type { Creature } from '../../creatures/genes';
import { lips, MOUTHED } from '../../creatures/mouth';
import { hazy } from '../../world/looks';
import { FRAMES, type Gait } from './gait';

/** One animal at one instant. `phase` is where it is in its beat, `effort` how much of the beat it makes, from 0, standing
 * still, and `bow` how far its head is down, in radians. The last three are what it makes of the skin of its kind (coats.ts). */
export type Figure = { at: THREE.Vector3; turn: THREE.Quaternion; long: number; phase: number; effort: number; bow: number; coat: THREE.Color; larger: number; stronger: number };
/** How fine a skin is, and from how many times its own length away the next one will do. */
const LEVELS = [{ fine: 64, eye: 16, until: 9 }, { fine: 26, eye: 8, until: 32 }, { fine: 12, eye: 4, until: Infinity }];
const MOST = 1600;

const BENT = `attribute vec4 ring,share;attribute vec3 manner;uniform sampler2D poses;uniform vec3 shape;
mat4 bone(float r,int f){int x=int(r)*3;vec4 a=texelFetch(poses,ivec2(x,f),0),b=texelFetch(poses,ivec2(x+1,f),0),c=texelFetch(poses,ivec2(x+2,f),0);return transpose(mat4(a,b,c,vec4(0.,0.,0.,1.)));}
mat4 bent(){float t=fract(manner.x)*${FRAMES}.;int f=int(t),g=(f+1)%${FRAMES};mat4 m=mat4(0.);
 for(int k=0;k<4;k++){float w=share[k];if(w<.02)continue;mat4 walk=bone(ring[k],f)*(1.-fract(t))+bone(ring[k],g)*fract(t);m+=w*(bone(ring[k],${FRAMES})*(1.-manner.y)+walk*manner.y);}return m;}
// the head goes down, and the front of the body with it, about its middle
vec3 bowed(vec3 p){float a=manner.z*smoothstep(0.,shape.y,p.z),y=p.y-shape.x,z=p.z;return vec3(p.x,shape.x+y*cos(a)-z*sin(a),z*cos(a)+y*sin(a));}`;

/** The shadow of a thing has no normals. */
const bend = (s: THREE.WebGLProgramParametersWithUniforms, more: Record<string, THREE.IUniform>, normals: boolean): void => {
  Object.assign(s.uniforms, more);
  s.vertexShader = s.vertexShader
    .replace('#include <common>', `#include <common>\n${BENT}`)
    .replace('#include <beginnormal_vertex>', normals ? 'mat4 posed=bent();vec3 objectNormal=normalize(mat3(posed)*normal);' : '')
    .replace('#include <begin_vertex>', `${normals ? '' : 'mat4 posed=bent();'}vec3 transformed=max(bowed((posed*vec4(position,1.)).xyz),vec3(-1e3,.0,-1e3));`);
};

/** What its body does not say of how a creature looks. */
type Looks = Pick<Creature, 'grain' | 'pupil' | 'mouth'>;

class Kind {
  readonly long: number;
  readonly stride: number;
  private meshes: THREE.InstancedMesh[];
  private own: { manner: THREE.InstancedBufferAttribute; pattern: THREE.InstancedBufferAttribute }[];
  private pose: THREE.DataTexture;

  constructor(gait: Gait, worn: THREE.Texture, { grain, pupil, mouth }: Looks, scene: THREE.Scene) {
    const { body, poses, rings } = gait;
    this.long = body.size;
    this.stride = gait.stride;
    this.pose = new THREE.DataTexture(poses, rings * 3, FRAMES + 1, THREE.RGBAFormat, THREE.FloatType);
    this.pose.needsUpdate = true;
    const still = poses.subarray(FRAMES * rings * 12);
    let [high, front] = [0, 0];
    body.rings.forEach((_, r) => {
      const [x, y, z] = [0, 1, 2].map((k) => (body.points[r * 12 + k]! + body.points[r * 12 + 6 + k]!) / 2) as [number, number, number];
      const row = (k: number): number => still[r * 12 + k * 4]! * x + still[r * 12 + k * 4 + 1]! * y + still[r * 12 + k * 4 + 2]! * z + still[r * 12 + k * 4 + 3]!;
      high += row(1) / rings;
      front = Math.max(front, row(2));
    });
    const uniforms = { poses: { value: this.pose }, shape: { value: new THREE.Vector3(high, front, 0) }, worn: { value: worn }, laid: { value: grain / (1.1 * body.size) }, whole: { value: body.size }, pupil: { value: pupil }, bite: { value: mouth.bite } };
    const mouths = Object.fromEntries(Object.entries(lips(body, mouth)).map(([n, value]) => [n, { value }]));

    const cloth = new THREE.MeshStandardMaterial({ roughness: 1 });
    cloth.onBeforeCompile = (s) => {
      bend(s, { ...uniforms, ...mouths }, true);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 eye;attribute vec2 pattern;varying vec3 rest_p,rest_n;varying vec4 eyed;varying vec2 patterned;').replace('vec3 transformed=', 'rest_p=position;rest_n=normal;eyed=eye;patterned=pattern;vec3 transformed=');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>
varying vec3 rest_p,rest_n;varying vec4 eyed;varying vec2 patterned;uniform sampler2D worn;uniform float laid,whole,pupil,bite;${LAID}
${MOUTHED}
${IRIS}
vec4 cloth(sampler2D m,vec3 p,vec3 t){vec3 q=laid_p(p/patterned.x);return texture2D(m,q.zy)*t.x+texture2D(m,q.xz)*t.y+texture2D(m,q.xy)*t.z;}`)
        // it wears the image of its kind, its colours nearer to their average or further from it as its own genes have it
        .replace('#include <color_fragment>', `vec3 rest=normalize(rest_n),laid_w=laid_t(rest),own=cloth(worn,rest_p,laid_w).rgb,even=textureLod(worn,vec2(.5),12.).rgb;
diffuseColor.rgb=max(even+(own-even)*patterned.y,own*.15)*vColor.rgb;
diffuseColor.rgb=mix(diffuseColor.rgb,mix(diffuseColor.rgb,vec3(1.,.9,.78),.4),smoothstep(-.25,-.95,rest.y)*.6);
float lip;diffuseColor.rgb=mouthed(rest_p,diffuseColor.rgb,.05,.25,bite,lip);
if(eyed.a>.5)diffuseColor.rgb=iris(normalize(eyed.xyz),pupil);`);
      drawn(s, PEN);
    };
    hazy(cloth);
    const shade = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    shade.onBeforeCompile = (s) => bend(s, uniforms, false);

    this.own = [];
    this.meshes = LEVELS.map(({ fine, eye }, level) => {
      const g = skinned(gait, fine, eye);
      const each = (name: string, numbers: number): THREE.InstancedBufferAttribute => {
        const list = new THREE.InstancedBufferAttribute(new Float32Array(MOST * numbers), numbers);
        list.setUsage(THREE.DynamicDrawUsage);
        g.setAttribute(name, list);
        return list;
      };
      this.own.push({ manner: each('manner', 3), pattern: each('pattern', 2) });
      const mesh = new THREE.InstancedMesh(g, cloth, MOST);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.setColorAt(0, new THREE.Color());
      mesh.count = 0;
      mesh.frustumCulled = false;
      mesh.customDepthMaterial = shade;
      mesh.castShadow = level < 2;
      mesh.receiveShadow = true;
      scene.add(mesh);
      return mesh;
    });
  }

  clear(): void {
    for (const m of this.meshes) m.count = 0;
  }

  private static matrix = new THREE.Matrix4();
  private static size = new THREE.Vector3();
  add({ at, turn, long, phase, effort, bow, coat, larger, stronger }: Figure, far: number): void {
    const level = LEVELS.findIndex((l) => far < l.until * long);
    const mesh = this.meshes[level]!;
    if (mesh.count >= MOST) return;
    const k = mesh.count++;
    mesh.setMatrixAt(k, Kind.matrix.compose(at, turn, Kind.size.setScalar(long / this.long)));
    mesh.setColorAt(k, coat);
    this.own[level]!.manner.setXYZ(k, phase, effort, bow);
    this.own[level]!.pattern.setXY(k, larger, stronger);
  }

  /** What has been added goes to the graphics card. */
  ready(): void {
    this.meshes.forEach((m, i) => {
      for (const list of [m.instanceMatrix, m.instanceColor!, ...Object.values(this.own[i]!)]) {
        list.clearUpdateRanges();
        list.addUpdateRange(0, m.count * list.itemSize);
        list.needsUpdate = true;
      }
    });
  }

  close(): void {
    this.pose.dispose();
    for (const m of this.meshes) {
      m.removeFromParent();
      m.geometry.dispose();
      m.dispose();
    }
  }
}

/** The skin of a body with its eyes, each point knowing the rings it follows. */
function skinned({ body }: Gait, fine: number, round: number): THREE.BufferGeometry {
  const { position, index, rings, weights } = flesh(body, fine);
  const [p, i, ring, share, eye] = [Array.from(position), Array.from(index), Array.from(rings), Array.from(weights), new Array((position.length / 3) * 4).fill(0) as number[]];
  const eyeball = ball(round);
  const looks = eyeball.getAttribute('position'); // where each point of an eye is on its ball
  for (const { ring: r, home } of sockets(body)) {
    const placed = eyeball.clone().applyMatrix4(home).getAttribute('position');
    const first = p.length / 3;
    i.push(...Array.from(eyeball.index!.array, (v) => v + first));
    for (let k = 0; k < placed.count; k++) {
      p.push(placed.getX(k), placed.getY(k), placed.getZ(k));
      ring.push(r, 0, 0, 0);
      share.push(1, 0, 0, 0);
      eye.push(looks.getX(k), looks.getY(k), looks.getZ(k), 1);
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [name, list, size] of [['position', p, 3], ['ring', ring, 4], ['share', share, 4], ['eye', eye, 4]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  g.setIndex(i);
  g.computeVertexNormals();
  return g;
}

export type Dressed = { gait: Gait; worn: THREE.Texture; looks: Looks };

const MANY = 24; // kinds ready to be drawn at once

export class Herd {
  private kinds = new Map<number, Kind>(); // the last to be drawn come last
  /** `dressed` tells how a kind looks, when it is first seen, and `gone` hears of one that has not been seen for long. */
  constructor(private scene: THREE.Scene, private dressed: (kind: number) => Dressed, private gone: (kind: number) => void) {}

  /** Those there are now, and no others. */
  draw(all: Iterable<Figure & { kind: number }>, eye: THREE.Vector3): void {
    for (const k of this.kinds.values()) k.clear();
    const there = new Set<number>();
    for (const f of all) {
      let kind = this.kinds.get(f.kind);
      if (!there.has(f.kind)) {
        there.add(f.kind);
        if (!kind) {
          const { gait, worn, looks } = this.dressed(f.kind);
          kind = new Kind(gait, worn, looks, this.scene);
        }
        this.kinds.delete(f.kind);
        this.kinds.set(f.kind, kind);
      }
      kind!.add(f, f.at.distanceTo(eye));
    }
    for (const [id, k] of this.kinds)
      if (there.has(id)) k.ready();
      else if (this.kinds.size > MANY) {
        k.close();
        this.kinds.delete(id);
        this.gone(id);
      }
  }
}
