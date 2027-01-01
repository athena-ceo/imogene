// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Where the head of a body is, and the mouth it carries. The mouth is painted on the skin from where each point of it is
// at rest, so that whatever draws a creature, alone or in a crowd, can give it the same one.
import * as THREE from 'three';
import type { Mouth } from './genes';
import type { Body } from './growth';

/** At rest: the tip of the head, the way it faces, its half width and half height there, how long it is, and its rings
 * from the tip back. `neck` are the rings between it and the trunk, from the head down, if it has any. */
export type Head = { tip: THREE.Vector3; way: THREE.Vector3; w: number; h: number; long: number; rings: number[]; neck: number[] };

const middle = ({ points }: Body, r: number): THREE.Vector3 => {
  const m = new THREE.Vector3();
  for (let i = 0; i < 12; i += 3) m.add(new THREE.Vector3().fromArray(points, r * 12 + i));
  return m.multiplyScalar(0.25);
};

/** The head is the part that carries the eyes: the start of the trunk, or a part of its own at the end of a neck.
 * One without eyes is taken to begin where its trunk does. */
export function head(body: Body): Head {
  const { rings, eyes } = body;
  const on = eyes.length ? eyes[0]!.on : 0;
  const { limb } = rings[on]!;
  let mine = rings.map((_, i) => i).filter((i) => rings[i]!.limb === limb);
  const neck: number[] = [];
  if (limb) {
    mine.reverse();
    for (let r = rings[mine.at(-1)!]!.on; rings[r]!.limb; r = rings[r]!.before < 0 ? rings[r]!.on : rings[r]!.before) neck.push(r);
  } else mine = (body.under ? mine.reverse() : mine).slice(0, Math.max(2, Math.ceil(mine.length * 0.3)));
  const [first, second] = [middle(body, mine[0]!), middle(body, mine[1]!)];
  const { w, h } = rings[mine[0]!]!;
  const way = first.clone().sub(second).normalize();
  const long = limb ? first.distanceTo(middle(body, mine.at(-1)!)) : 1.7 * rings[mine[1]!]!.w;
  return { tip: first.addScaledVector(way, Math.min(w, h)), way, w, h, long, rings: mine, neck };
}

/** What the painting needs to know of a body. `bite` is among them, and a crowd may give each its own instead. */
export type Lips = { mouth_tip: THREE.Vector3; mouth_way: THREE.Vector3; mouth_size: THREE.Vector4; mouth_kind: THREE.Vector2 };
export function lips(body: Body, { wide, round }: Mouth): Lips {
  const { tip, way, w, h, long, rings } = head(body);
  const thick = body.rings[rings[Math.min(1, rings.length - 1)]!]!;
  const reach = Math.max(thick.w * (0.45 + 0.75 * wide), long * (0.28 + 0.5 * wide) * (rings.length && body.rings[rings[0]!]!.limb ? 1 : 0));
  return { mouth_tip: tip, mouth_way: way, mouth_size: new THREE.Vector4(w, h, reach, Math.min(thick.w, thick.h)), mouth_kind: new THREE.Vector2(wide, round) };
}

/** `mouthed(p, skin, open, smile, bite, high)`: the colour at `p`, a point of the body at rest whose skin is `skin`, and
 * how far the lips and teeth stand out there. `open` goes from 0 to 1, `smile` from -1 to 1. */
export const MOUTHED = `uniform vec3 mouth_tip,mouth_way;uniform vec4 mouth_size;uniform vec2 mouth_kind;
vec3 mouthed(vec3 p,vec3 skin,float open,float smile,float bite,out float high){
 high=0.;vec3 side=normalize(cross(mouth_way,vec3(0,1,0))),top=cross(side,mouth_way),d=p-mouth_tip;
 float x=dot(d,side),y=dot(d,top),back=-dot(d,mouth_way),thick=mouth_size.w,reach=mouth_size.z;
 if(back<-.4*thick||length(d)>reach*2.2+thick*2.)return skin;
 vec3 lip=mix(skin*vec3(.8,.42,.36),vec3(.42,.1,.09),.35),deep=vec3(.13,.012,.03),ivory=vec3(.96,.9,.76);
 float soft=max(fwidth(y),fwidth(x))*.8+1e-5;
 if(mouth_kind.y>.5){ // a ring of plates, which closes like the eye of a camera
  vec2 q=vec2(x,y+.12*mouth_size.y)/(vec2(mouth_size.x,mouth_size.y)*(.62+.5*mouth_kind.x));float r=length(q),a=atan(q.y,q.x);
  if(back>1.6*thick||r>1.25)return skin;
  float n=12.,k=abs(fract(a/6.28318*n)-.5)*2.,f=max(fwidth(r),1e-4);
  float hole=mix(.16,.62,open),edge=hole+(1.-k)*-.12*(.3+bite)+.1*k;
  vec3 plate=mix(mix(ivory,skin,.3),ivory*vec3(.8,.62,.5),smoothstep(.75,1.,k))*(.62+.45*r);
  plate=mix(plate,deep,smoothstep(.86,.97,k)*.8);
  vec3 c=mix(deep,plate,smoothstep(edge-f,edge+f,r));
  c=mix(c,lip,smoothstep(.9-f,.9+f,r));high=smoothstep(1.2,1.,r)*smoothstep(edge-.05,edge+.05,r)*(1.-.6*smoothstep(.7,1.,k));
  return mix(c,skin,smoothstep(1.08-f,1.08+f,r));
 }
 float s=length(vec2(x,max(back,0.)))/reach,e=min(s,1.);
 float line=-.2*mouth_size.y+smile*.42*thick*e*e;
 float gap=thick*(.03+.75*open+.12*mouth_kind.y)*sqrt(max(1.-e*e,0.));
 float v=y-line+gap*.55; // the lower jaw is what drops
 float beyond=max(s-1.,0.)*reach,off=length(vec2(beyond,max(abs(v)-gap,0.)));
 float full=thick*mix(.15,.07,bite);
 // teeth: flat ones that meet, or points, long ones among the short
 float along=s*reach/(thick*mix(.2,.27,bite)),t=abs(fract(along)-.5)*2.,which=mod(floor(along),3.);
 float tall=thick*mix(.1,.3-.08*which,bite)*smoothstep(1.,.8,s),shape=mix(1.-smoothstep(.8,1.,t),1.-t,smoothstep(.2,.7,bite));
 float up=gap-v,down=gap+v,upper=step(up,down);
 float rootless=min(up,down),tooth=smoothstep(-soft,soft,tall*shape-rootless);
 float over=smoothstep(.45,.8,bite)*smoothstep(-soft,soft,tall*shape-(gap-v))*step(v,gap)*step(0.,1.-s); // the upper ones show when it is shut
 vec3 inside=mix(deep,vec3(.62,.16,.17),smoothstep(.1,.9,-v/max(gap,1e-4))*smoothstep(.25,.6,open));
 inside=mix(inside,ivory*(.75+.25*shape),tooth*step(off,0.)*smoothstep(.04,.16,open+.12*bite));
 vec3 c=mix(inside,lip,smoothstep(0.,soft,off));
 c=mix(c,skin,smoothstep(full-soft,full+soft,off));
 c=mix(c,ivory,over);
 high=smoothstep(full*1.6,full*.5,off)*smoothstep(-soft,full*.4,off)+over;
 return c;
}`;
