// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// One that stays where it stands: it grows from its foot, gives way to the swell or to the wind, and draws in its arms when something comes near.
import * as THREE from 'three';
import { drawn } from '../creatures/drawn';
import type { Hsl, Rooted } from './genome';

/** What they all feel: the time, and how strong the water moves. */
export const water = { clock: { value: 0 }, swell: { value: 1 } };

const HELD = `
attribute vec3 source,foot,base,look;attribute vec2 give;uniform float clock,swell,age,shut;varying vec3 rest_p,seen_look;
vec3 turned(vec3 v,vec3 k,float a){float c=cos(a),s=sin(a);return v*c+cross(k,v)*s+k*dot(k,v)*(1.-c);}
// the swell goes to and fro, and passes over the seabed as a wave
float pull(vec3 at,float late){vec3 w=(modelMatrix*vec4(at,1.)).xyz;float p=dot(w.xz,vec2(.5,.18));return swell*(.22+.3*sin(clock*.95-p-late)+.1*sin(clock*2.3-p*2.1-late*1.7));}`;
const MOVED = `rest_p=position;seen_look=look;
float out_=smoothstep(look.z,look.z+.16,age*1.18);vec3 hinge=base,transformed=mix(source,position,out_),lie=objectNormal,across=normalize(vec3(-.34,0.,-.94));
if(give.y>0.){
 float own=dot(base,vec3(37.,11.,53.)),u=give.y;vec3 k=normalize(vec3(cos(own),.25,sin(own)));
 float a=u*pull(base,1.6*give.x+1.4*u)*.9,b=u*.2*sin(clock*.8+own-2.6*u);
 vec3 r=transformed-base;
 r=turned(turned(r,across,a),k,b);lie=turned(turned(lie,across,a),k,b);
 r*=1.-.8*shut;vec3 inward=vec3(foot.x-base.x,-.12,foot.z-base.z);r+=inward*shut*.75;
 transformed=base+r;}
if(give.x>0.){
 float a=pow(give.x,1.35)*pull(foot,1.5*give.x);
 transformed=foot+turned(transformed-foot,across,a);lie=turned(lie,across,a);}`;

/** The same movement for what is seen and for the shadow. */
function held(s: THREE.WebGLProgramParametersWithUniforms, uniforms: Record<string, THREE.IUniform>): void {
  Object.assign(s.uniforms, uniforms);
  s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>${HELD}`);
}

/** How a body is coloured, from what each of its points says in `seen_look`. All with one `key` share `head` and `colour`. */
export type Dress = { key: string; uniforms: Record<string, THREE.IUniform>; head: string; colour: string };
export const painted = ([h, s, l]: Hsl): THREE.IUniform<THREE.Color> => ({ value: new THREE.Color().setHSL(h, s, l) });

/** What grows on the seabed: three colours from its foot to its ends, and polyps. */
export const wet = ({ colours: [c0, c1, c2], dots }: Rooted): Dress => ({
  key: 'rooted', uniforms: { c0: painted(c0), c1: painted(c1), c2: painted(c2), dots: { value: dots } }, head: 'uniform vec3 c0,c1,c2;uniform float dots;',
  colour: `float hue=seen_look.x;
diffuseColor.rgb=mix(mix(c0,c1,smoothstep(0.,.45,hue)),c2,smoothstep(.62,1.,hue));
diffuseColor.rgb*=1.-.42*smoothstep(.65,.15,seen_look.y)*step(.001,seen_look.y);
vec3 cell=rest_p*34.,mid=floor(cell)+.5;mid+=.22*sin(mid.yzx*vec3(12.9,78.2,37.7));
float w=fwidth(cell.x)+fwidth(cell.y)+fwidth(cell.z);
diffuseColor.rgb=mix(diffuseColor.rgb,mix(c2,vec3(1.),.35),dots*.75*(1.-smoothstep(.2,.3+w*.3,length(cell-mid)))*(1.-smoothstep(.3,.9,w)));`,
});

export class Stand<K = Rooted> {
  readonly mesh: THREE.Mesh;
  private uniforms;
  private age = 0;

  /** `shuts`: whether it draws in when something comes near. */
  constructor(readonly genes: K, geometry: THREE.BufferGeometry, { key, uniforms, head, colour }: Dress, private late = 0, readonly shuts = false) {
    this.uniforms = { ...water, age: { value: 0 }, shut: { value: 0 }, ...uniforms };
    const m = new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide });
    m.customProgramCacheKey = () => key;
    m.onBeforeCompile = (s) => {
      held(s, this.uniforms);
      s.vertexShader = s.vertexShader
        // the normal is asked for before the place, and both turn together
        .replace('#include <defaultnormal_vertex>', `${MOVED}\nobjectNormal=lie;\n#include <defaultnormal_vertex>`).replace('#include <begin_vertex>', '');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\n${head}varying vec3 rest_p,seen_look;`)
        .replace('#include <color_fragment>', colour);
      drawn(s);
      // thin edges let the light of the surface through
      s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', 'gl_FragColor.rgb+=diffuseColor.rgb*pow(1.-abs(dot(normal,normalize(vViewPosition))),2.5)*.3;\n#include <fog_fragment>');
    };
    const shade = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
    shade.customProgramCacheKey = () => 'rooted shade';
    shade.onBeforeCompile = (s) => {
      held(s, this.uniforms);
      s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 objectNormal=vec3(0.,1.,0.);\n${MOVED}`);
    };
    this.mesh = new THREE.Mesh(geometry, m);
    this.mesh.customDepthMaterial = shade;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
  }

  /** `near`: how close, in metres, whatever could eat it is. */
  moment(dt: number, near = Infinity): void {
    this.late -= dt;
    if (this.late < 0) this.age = Math.min(1, this.age + dt / 3.5);
    this.uniforms.age.value = this.age;
    if (!this.shuts) return;
    const shut = this.uniforms.shut;
    const wanted = near < 1.1 ? 1 : 0;
    shut.value += (wanted - shut.value) * (1 - Math.exp(-dt * (wanted ? 9 : 0.7))); // in at once, and slowly out again
  }

  /** Its body may be that of others too, so it is left to whoever gave it. */
  close(): void {
    this.mesh.removeFromParent();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.customDepthMaterial!.dispose();
  }
}
