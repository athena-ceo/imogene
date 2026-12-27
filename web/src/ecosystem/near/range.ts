// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The whole island as somewhere animals live: the one people walk on, with a grass that is grazed and grows again.
import * as THREE from 'three';
import { Shore } from '../../creatures/shore';
import { blade } from '../../world/plants';
import type { Isle } from '../../world/isle';
import { chance } from '../../world/land';
import { hazy } from '../../world/looks';
import type { Skins } from '../../world/skins';
import { cells, type Country, metres, survey, WIDE } from '../country';

const [TUFT, DENSE] = [3, 9]; // blades in each metre, and in a thicket
const [LOW, TALL] = [0.42, 1.25]; // how high grass and thickets grow, in metres

export class Range extends Shore {
  readonly country: Country;
  private lawn?: { mesh: THREE.InstancedMesh; plant: THREE.DataTexture; wind: { value: number } };

  /** `country` is what its animals know of it, if they have lived here before. */
  constructor(skins: Skins<string>, isle: Isle, country?: Country) {
    super(skins, isle);
    // what grows on it is what the animals eat, so the grass that never changes makes room
    for (const o of this.island.wearing) if ((o as THREE.InstancedMesh).isInstancedMesh) o.visible = false;
    const { land } = isle;
    this.country = country ?? survey({ height: this.ground, slope: (x, z) => land.slope(x, z), blocked: (x, z) => this.obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 0.35) });
  }

  override dry = (x: number, z: number): boolean => this.country.land[Math.floor(cells(z)) * WIDE + Math.floor(cells(x))] === 1;
  /** `far` is how far one looks from. */
  shade = (far: number): void => this.island.shade(far < 14 ? 13 : 48);
  override moment(time: number, at: THREE.Vector3): void {
    super.moment(time, at);
    if (this.lawn) this.lawn.wind.value = time;
  }

  /** Every metre has its blades, as high as what is left of the plant there. */
  sow(thicket: ArrayLike<number>): void {
    this.lawn?.mesh.removeFromParent();
    const { land } = this.country;
    const c = chance(77);
    const plant = new THREE.DataTexture(new Uint8Array(WIDE * WIDE), WIDE, WIDE, THREE.RedFormat, THREE.UnsignedByteType);
    const wind = { value: 0 };
    const m = new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { plant: { value: plant }, wind });
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 cell;uniform sampler2D plant;uniform float wind;')
        .replace('#include <begin_vertex>', `float grown=texelFetch(plant,ivec2(cell.xy),0).r;vec3 transformed=position;
transformed.y*=(.12+.88*smoothstep(.0,.75,grown))*cell.z;transformed.xz*=step(.02,grown)*mix(.7,1.,grown);
{vec3 foot=instanceMatrix[3].xyz;float g=sin(wind*1.1+foot.x*.16+foot.z*.11)+.45*sin(wind*2.3+foot.x*.5-foot.z*.37);transformed.xz+=vec2(.8,.45)*g*.12*transformed.y*transformed.y;}`);
    };
    const spots: number[] = [];
    for (let k = 0; k < land.length; k++) if (land[k]) for (let n = thicket[k] ? DENSE : TUFT; n > 0; n--) spots.push(k);
    const g = blade();
    const cell = new Float32Array(spots.length * 3);
    const mesh = new THREE.InstancedMesh(g, hazy(m), spots.length);
    const at = new THREE.Matrix4();
    const [p, q, s, up] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3(0, 1, 0)];
    const colour = this.skins.colours('underside');
    const deep = new THREE.Color('#1d3b35');
    spots.forEach((k, i) => {
      const [x, z] = [metres((k % WIDE) + c()), metres(Math.floor(k / WIDE) + c())];
      const wide = thicket[k] ? 1.7 : 1;
      mesh.setMatrixAt(i, at.compose(p.set(x, this.ground(x, z) - 0.03, z), q.setFromAxisAngle(up, c() * 6.283), s.set(wide, 1, wide)));
      const tint = colour(x / 26 - Math.round(x / 52) * 2, z / 26 - Math.round(z / 52) * 2).multiplyScalar(0.8 + 0.4 * c());
      mesh.setColorAt(i, thicket[k] ? tint.lerp(deep, 0.6) : tint);
      cell.set([k % WIDE, Math.floor(k / WIDE), (thicket[k] ? TALL : LOW) * (0.6 + 0.7 * c())], i * 3);
    });
    g.setAttribute('cell', new THREE.InstancedBufferAttribute(cell, 3));
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    this.lawn = { mesh, plant, wind };
  }

  /** How much of the plant there is in each metre, from 0 to 255. */
  grown(write: (into: Uint8Array) => void): void {
    if (!this.lawn) return;
    write(this.lawn.plant.image.data as Uint8Array);
    this.lawn.plant.needsUpdate = true;
  }
}
