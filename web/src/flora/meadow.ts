// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// An open place on land, as somewhere things live: low ground drawn in contours, hills far away, and a wide sky.
import * as THREE from 'three';
import type { Place, Somewhere } from '../creatures/setting';
import type { Obstacle } from '../world/land';

const AIR = '#eaa98a';
const [CLEAR, HIDDEN] = [22, 130]; // metres from which the air begins to hide things, and where nothing is left to see
const LIT = 14; // metres around the middle where things throw a shadow
const ground = (x: number, z: number): number => {
  const [far, way] = [Math.hypot(x, z), Math.atan2(x, -z)];
  const range = THREE.MathUtils.smoothstep(far, 28, 62 + 8 * Math.sin(way * 3)); // hills all around, or the land would end in a line
  return 0.06 * Math.sin(x * 0.6 + Math.sin(z * 0.4)) * Math.sin(z * 0.5) * (1 - range) + range * (5.5 + 2.6 * Math.sin(way * 5 + 1.2) + 1.5 * Math.sin(way * 11 + far * 0.05) + 0.7 * Math.sin(way * 23));
};

function land(): THREE.Mesh {
  const g = new THREE.PlaneGeometry(260, 260, 260, 260).rotateX(-Math.PI / 2);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) p.setY(i, ground(p.getX(i), p.getZ(i)));
  g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ roughness: 1 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 at_p;').replace('#include <begin_vertex>', '#include <begin_vertex>\nat_p=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 at_p;').replace(
      '#include <map_fragment>',
      `vec2 q=at_p.xz;float wave=sin(q.x*.33+1.4*sin(q.y*.21))+sin(q.y*.41+1.2*sin(q.x*.17+2.));
float w=fwidth(wave)*1.2+.01;
diffuseColor.rgb=mix(vec3(.80,.50,.27),vec3(.87,.62,.33),smoothstep(-w,w,wave+.35));
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.56,.58,.27),smoothstep(-w,w,wave-.75));
float stone=sin(q.x*7.3+2.*sin(q.y*3.1))*sin(q.y*6.7+2.*sin(q.x*2.9));diffuseColor.rgb*=1.-.13*smoothstep(.93,.95,stone)*(1.-smoothstep(.2,.6,fwidth(q.x)*7.));`,
    );
  };
  const mesh = new THREE.Mesh(g, m);
  mesh.receiveShadow = true;
  return mesh;
}

function sky(): THREE.Mesh {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 way;void main(){way=position;gl_Position=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}',
    fragmentShader: `varying vec3 way;void main(){vec3 d=normalize(way);float up=max(d.y,0.),a=atan(d.x,-d.z);
vec3 c=mix(vec3(.90,.58,.40),vec3(.86,.70,.55),smoothstep(0.,.16,up));c=mix(c,vec3(.20,.56,.62),smoothstep(.12,.3,up));c=mix(c,vec3(.05,.24,.40),smoothstep(.28,.75,up));
// long clouds with a clean edge
for(int i=0;i<3;i++){float n=float(i),h=.15+.09*n+.018*sin(a*3.+n*2.)+.01*sin(a*11.+n),t=.016*(1.+.8*sin(a*2.+n*2.6)),e=fwidth(d.y)*1.5;c=mix(c,mix(vec3(.99,.86,.72),c,.25*n),smoothstep(t+e,t,abs(d.y-h))*step(0.,t));}
gl_FragColor=vec4(c*c*1.05,1.);}`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(200, 48, 32), m);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return mesh;
}

class Meadow implements Place {
  readonly scene = new THREE.Scene();
  readonly home = new THREE.Vector3();
  readonly facing = 0;
  readonly far = 260;
  readonly room = 1.35;
  readonly obstacles: Obstacle[] = [];
  readonly ground = ground;

  constructor() {
    const { scene } = this;
    scene.fog = new THREE.Fog(AIR, CLEAR, HIDDEN);
    const sun = new THREE.DirectionalLight('#ffe9c4', 3.4);
    sun.position.set(-9, 13, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.normalBias = 0.02;
    Object.assign(sun.shadow.camera, { left: -LIT, right: LIT, top: LIT, bottom: -LIT, far: 50 });
    scene.add(sun, new THREE.HemisphereLight('#bfe0ec', '#c9946a', 1.9), land(), sky());
  }

  dry = (): boolean => true;
  dressed = (): void => undefined; // its own fog does it
  ratio = (): void => undefined;
  moment = (): void => undefined;
}

export const meadow: Somewhere = { worn: {}, made: () => new Meadow() };
