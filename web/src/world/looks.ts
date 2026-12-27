// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// How the ground, the sea, the sky and the air are drawn, and the line around everything.
import * as THREE from 'three';
import type { Climate } from './climates';
import { HALF, type Land } from './land';
import type { Skin } from './skins';

/** One air for all that is in it. */
const air = { haze: { value: new THREE.Color() }, glare: { value: new THREE.Color() }, sun: { value: new THREE.Vector3(0, 1, 0) }, thick: { value: 0.004 }, stars: { value: 0 }, part: { value: 1 } };
export const [SUN, HAZE] = [air.sun.value, air.haze.value];
/** From here on, everything is seen in this climate. */
export function weather({ sun: [turn, high], light, haze, thick, stars }: Climate): void {
  SUN.set(Math.sin(turn) * Math.cos(high), Math.sin(high), Math.cos(turn) * Math.cos(high));
  HAZE.set(haze);
  air.glare.value.set(light).lerp(HAZE, 0.25);
  air.thick.value = thick;
  air.stars.value = stars;
}
const AIR = `uniform vec3 haze,sun,glare;uniform float thick,part;
vec3 air(vec3 c,vec3 from,vec3 to){vec3 way=to-from;float far=length(way),much=1.-exp(-pow(far*thick*part,1.6));vec3 tint=mix(haze,glare,pow(max(dot(way/far,sun),0.),6.)*.6);return mix(c,tint,much);}`;
/** From high above, one looks through less of the air than its thickness says. */
export const thin = (part: number): void => void (air.part.value = part);

/** Three images share the ground: one near the water, one on the level, one where it is steep. */
export function ground(land: Land, skins: { sand: Skin; moss: Skin; cliff: Skin }): THREE.Mesh {
  const n = 440;
  const g = new THREE.PlaneGeometry(HALF * 2, HALF * 2, n, n).rotateX(-Math.PI / 2);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) p.setY(i, land.height(p.getX(i), p.getZ(i)));
  g.computeVertexNormals();
  const m = new THREE.MeshLambertMaterial();
  const dry = { value: land.plan.dry };
  m.onBeforeCompile = (s) => {
    for (const [name, { map, bumpMap }] of Object.entries(skins)) Object.assign(s.uniforms, { [`${name}_map`]: { value: map }, [`${name}_high`]: { value: bumpMap } });
    s.uniforms.dry = dry;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 at,up;').replace('#include <begin_vertex>', '#include <begin_vertex>\nat=position;up=normal;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 at,up;uniform float dry;uniform sampler2D sand_map,sand_high,moss_map,moss_high,cliff_map,cliff_high;
vec3 share(vec3 p,vec3 n){float wander=.9*sin(p.x*.21+1.)+.8*sin(p.z*.17-p.x*.09),steep=smoothstep(.86,.7,n.y+.02*wander),low=smoothstep(dry+.6,dry-.6,p.y+wander*.5);return vec3(low*(1.-steep),(1.-low)*(1.-steep),steep);}
vec4 worn(sampler2D a,sampler2D b,sampler2D c,vec3 p,vec3 w,vec3 t){
 vec4 side=vec4(0.);for(int i=0;i<2;i++){float s=i==0?.055:.23;side+=(i==0?.62:.38)*(texture2D(c,p.zy*vec2(1.,1.4)*s)*t.x+texture2D(c,p.xy*vec2(1.,1.4)*s)*t.z+texture2D(c,p.xz*s)*t.y);} // broad strata, and fine ones for close by

 vec4 sand=texture2D(a,p.xz*.05);
 return sand*w.x+texture2D(b,p.xz*.07)*w.y+side*w.z;}
float raised(vec3 p,vec3 w,vec3 t){return dot(vec3(worn(sand_high,moss_high,cliff_high,p,w,t).r),vec3(1./3.))*(w.x*.35+w.y*.75+w.z*1.5);}`,
      )
      .replace(
        '#include <map_fragment>',
        `vec3 n0=normalize(up),w=share(at,n0),t=pow(abs(n0),vec3(4.));t/=t.x+t.y+t.z;
diffuseColor.rgb*=worn(sand_map,moss_map,cliff_map,at,w,t).rgb*1.12;
diffuseColor.rgb*=mix(vec3(.45,.72,.78),vec3(1.),smoothstep(-2.6,.12,at.y))*mix(.72,1.,smoothstep(.02,.5,at.y+.12));`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `{vec3 dx=dFdx(at),dy=dFdy(at);
// close by, a dot is finer than the image: the height is felt over a few centimetres instead, or its grain would show
float kx=max(1.,.07/max(length(dx),1e-6)),ky=max(1.,.07/max(length(dy),1e-6)),h=raised(at,w,t),hx=(raised(at+dx*kx,w,t)-h)/kx,hy=(raised(at+dy*ky,w,t)-h)/ky;
vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float d=dot(sx,r1);
normal=normalize(abs(d)*normal-sign(d)*(hx*r1+hy*r2));}`,
      );
  };
  const mesh = new THREE.Mesh(g, m);
  mesh.receiveShadow = true;
  return mesh;
}

/** The sea wears an image that moves. Near the shore it clears, and lines of foam follow its depth. */
export function sea(land: Land, map: THREE.Texture, climate: Climate): { mesh: THREE.Mesh; time: { value: number } } {
  const n = Math.sqrt(land.heights.length);
  const bed = new THREE.DataTexture(land.heights, n, n, THREE.RedFormat, THREE.FloatType);
  bed.minFilter = bed.magFilter = THREE.NearestFilter;
  bed.needsUpdate = true;
  const time = { value: 0 };
  const m = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: { map: { value: map }, bed: { value: bed }, time, shallow: { value: new THREE.Color(climate.shallow) }, high: { value: new THREE.Color(climate.above) }, ...air },
    vertexShader: `varying vec3 at;void main(){vec4 w=modelMatrix*vec4(position,1.);at=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `varying vec3 at;uniform sampler2D map,bed;uniform float time;uniform vec3 shallow,high;${AIR}
float deep(vec2 p){if(max(abs(p.x),abs(p.y))>${HALF - 1}.)return 9.;vec2 q=(p/${HALF * 2}.+.5)*${n - 1}.,f=fract(q);ivec2 i=ivec2(q);
 return -mix(mix(texelFetch(bed,i,0).r,texelFetch(bed,i+ivec2(1,0),0).r,f.x),mix(texelFetch(bed,i+ivec2(0,1),0).r,texelFetch(bed,i+1,0).r,f.x),f.y);}
void main(){vec2 p=at.xz;float d=deep(p),far=length(cameraPosition-at);
 vec3 a=texture2D(map,p*.052).rgb,b=texture2D(map,p.yx*.021+.3).rgb,c=mix(a,b,.45);
 // the image is read as a swell: its lightness is height
 vec2 e=vec2(.35,0.);float h=dot(a+b,vec3(.33)),hx=dot(texture2D(map,(p+e.xy)*.052).rgb+texture2D(map,(p+e.xy).yx*.021+.3).rgb,vec3(.33))-h,hy=dot(texture2D(map,(p+e.yx)*.052).rgb+texture2D(map,(p+e.yx).yx*.021+.3).rgb,vec3(.33))-h;
 float still=1.1*exp(-far*.016);vec3 n=normalize(vec3(-hx*still,1.,-hy*still)),v=normalize(cameraPosition-at),r=reflect(-v,n);float bend=pow(1.-max(dot(n,v),0.),4.);
 vec3 sky=mix(haze*.9,high*.6,smoothstep(0.,.5,r.y));
 c=mix(c*1.15,shallow,smoothstep(3.6,.2,d)*.45);
 c=mix(c,sky,bend*.62);c+=glare*(pow(max(dot(r,sun),0.),90.)*1.5+pow(max(dot(r,sun),0.),12.)*.16);
 float ring=d*2.1-time*.16+.55*sin(p.x*.33+time*.2)*sin(p.y*.29-time*.13),w=fwidth(ring),wide=.045*w/max(length(fwidth(p)),1e-4),line=1.-smoothstep(wide,wide+1.4*w,abs(fract(ring)-.5));
 float shore=smoothstep(2.1,.1,d),foam=max(line*shore*.8,smoothstep(.12+.05*sin(time*.7+p.x*.4),.0,d));
 c=mix(c,mix(vec3(1.),glare,.3),clamp(foam,0.,1.)*step(-.02,d));
 float seen=mix(.42,.97,smoothstep(.0,2.8,d));seen=max(max(seen,foam),bend);
 gl_FragColor=vec4(air(c,cameraPosition,at),seen);}`,
  });
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(900, 64).rotateX(-Math.PI / 2), m);
  return { mesh, time };
}

/** An image overhead, its middle at the zenith, going into haze towards the horizon, and a sun with rings. */
export function sky(map: THREE.Texture): { mesh: THREE.Mesh; time: { value: number } } {
  const time = { value: 0 };
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { map: { value: map }, time, ...air },
    vertexShader: `varying vec3 way;void main(){way=position;gl_Position=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}`,
    fragmentShader: `varying vec3 way;uniform sampler2D map;uniform float time,stars;${AIR}
float star(vec3 d){vec3 p=d*70.,i=floor(p),f=fract(p)-.5;float h=fract(sin(dot(i,vec3(127.1,311.7,74.7)))*43758.5);return step(.965,h)*smoothstep(.16+.2*fract(h*91.),.02,length(f))*(.6+.4*sin(time*2.+h*900.));}
void main(){vec3 d=normalize(way);float up=max(d.y,0.);vec2 q=d.xz/(up+.32)*.34;float a=time*.0012;q=mat2(cos(a),-sin(a),sin(a),cos(a))*q;
 vec3 c=texture2D(map,q*.5+.5).rgb;c=mix(c,mix(c,haze,.5)*1.12,smoothstep(.55,.05,up));c+=stars*star(d)*smoothstep(.08,.4,up);
 float s=dot(d,sun);c=mix(haze*mix(vec3(1.),vec3(1.1,1.03,.9),smoothstep(.4,1.,s)),c,smoothstep(.0,.42,up));
 float far=acos(clamp(s,-1.,1.));c+=glare*exp(-far*5.)*.36;
 float w=fwidth(far)+.0006;for(int i=0;i<3;i++){float r=.105+.034*float(i)+.003*sin(time*.4+float(i)*2.);c=mix(c,mix(glare,vec3(1.),.5),(1.-smoothstep(w,2.*w,abs(far-r)))*(.55-.15*float(i)));}
 c=mix(mix(glare,vec3(1.),.7),c,smoothstep(.072,.072+2.*w,far));gl_FragColor=vec4(c,1.);}`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(500, 48, 32), m);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return { mesh, time };
}

/** Haze for every ordinary material, the same as in the sea. */
export function hazy<M extends THREE.Material>(m: M): M {
  const before = m.onBeforeCompile.bind(m);
  // shaders are shared by this key, which by default would be the text of the function below: the same for every material
  const key = `hazy ${m.customProgramCacheKey()}`;
  m.customProgramCacheKey = () => key;
  m.onBeforeCompile = (s, r) => {
    before(s, r);
    Object.assign(s.uniforms, air);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 hazy_at;').replace(
      '#include <project_vertex>',
      `#include <project_vertex>
{vec4 w=vec4(transformed,1.);
#ifdef USE_INSTANCING
 w=instanceMatrix*w;
#endif
 hazy_at=(modelMatrix*w).xyz;}`,
    );
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 hazy_at;${AIR}`).replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb=air(gl_FragColor.rgb,cameraPosition,hazy_at);');
  };
  return m;
}

/** An even line where one thing ends and another begins, and where a surface folds. Then the picture is developed. */
export class Ink {
  readonly target: THREE.WebGLRenderTarget;
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private material: THREE.ShaderMaterial;

  constructor(near: number, far: number) {
    this.target = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(2, 2, THREE.FloatType) });
    this.material = new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: { seen: { value: this.target.texture }, depth: { value: this.target.depthTexture }, size: { value: new THREE.Vector2() }, wide: { value: 1 }, range: { value: new THREE.Vector2(near, far) } },
      vertexShader: 'varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `varying vec2 q;uniform sampler2D seen;uniform highp sampler2D depth;uniform vec2 size,range;uniform float wide;
float far(vec2 o){float d=texture2D(depth,q+o*wide/size).r*2.-1.;return 2.*range.x*range.y/(range.y+range.x-d*(range.y-range.x));}
void main(){vec3 c=texture2D(seen,q).rgb;float d=far(vec2(0.));
 // on a plane, one over the distance is even: what is left of its second difference is an edge or a fold
 float k=1./d,a=abs(1./far(vec2(1,0))+1./far(vec2(-1,0))-2.*k)+abs(1./far(vec2(0,1))+1./far(vec2(0,-1))-2.*k)+.5*abs(1./far(vec2(1,1))+1./far(vec2(-1,-1))-2.*k)+.5*abs(1./far(vec2(1,-1))+1./far(vec2(-1,1))-2.*k);
 float line=smoothstep(.035,.12,a*d)*smoothstep(170.,25.,d);
 c=mix(c,c*vec3(.16,.14,.24)+vec3(.012,.008,.03),line*.82);
 c=c/(1.+max(max(c.r,max(c.g,c.b))-.78,0.)*.72);vec2 e=q-.5;c*=1.-.42*dot(e,e);
 float l=dot(c,vec3(.2126,.7152,.0722));c=max(mix(vec3(l),c,1.07),0.);
 gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}`,
    });
    this.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material));
  }

  resize(width: number, height: number, ratio: number): void {
    this.target.setSize(width, height);
    this.material.uniforms.size!.value.set(width, height);
    this.material.uniforms.wide!.value = Math.max(0.8, ratio * 0.62);
  }

  draw(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): void {
    renderer.setRenderTarget(this.target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(this.scene, this.camera);
  }
}
