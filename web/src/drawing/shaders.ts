// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The two ways of running a program on the graphics card, made from the same operations and the same gene code:
// one ready-made shader that runs any program, for small images at once, and a shader of its own for a large image.
import { CONVERT, GENES } from './catalogue';
import type { Law, Op, Program, Vec4 } from './plan';

const HEAD = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DArray;
#define N(v) vec4(float(v))
`;

export const VERTEX = `#version 300 es
void main(){gl_Position=vec4(vec2(gl_VertexID%2,gl_VertexID/2)*4.-1.,0.,1.);}`;

// a tile of a sheet for each program
export const TILE_VERTEX = `#version 300 es
uniform ivec2 grid;out vec2 uv;flat out int program;
void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1);uv=c;program=gl_InstanceID;
 gl_Position=vec4((c+vec2(gl_InstanceID%grid.x,gl_InstanceID/grid.x))/vec2(grid)*2.-1.,0.,1.);}`;

const COLOUR = `
vec3 linear(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));}
vec3 gamma(vec3 c){c=clamp(c,0.,1.);return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}
vec3 to_lab(vec3 c){c=linear(clamp(c,0.,1.));vec3 l=pow(vec3(dot(c,vec3(.4122215,.5363325,.0514460)),dot(c,vec3(.2119035,.6806995,.1073970)),dot(c,vec3(.0883025,.2817188,.6299787))),vec3(1./3.));
 return vec3(dot(l,vec3(.2104543,.7936178,-.0040720)),dot(l,vec3(1.9779985,-2.4285922,.4505937)),dot(l,vec3(.0259040,.7827718,-.8086758)));}
vec3 from_lab(vec3 c){vec3 l=vec3(c.x+.3963378*c.y+.2158038*c.z,c.x-.1055613*c.y-.0638542*c.z,c.x-.0894842*c.y-1.2914855*c.z);l=l*l*l;
 return gamma(vec3(dot(l,vec3(4.0767417,-3.3077116,.2309699)),dot(l,vec3(-1.2684380,2.6097574,-.3413194)),dot(l,vec3(-.0041961,-.7034186,1.7076147))));}
`;

const NOISE = `
float hash(vec2 p){uvec2 q=uvec2(ivec2(floor(p)))*uvec2(1597334673u,3812015801u);uint n=(q.x^q.y)*1597334673u;n^=n>>15;return float(n*2246822519u>>8)/16777216.;}
float pull(vec2 i,vec2 d){float a=6.2831853*hash(i);return dot(vec2(cos(a),sin(a)),d);}
float soft(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.);
 return .5+.75*mix(mix(pull(i,f),pull(i+vec2(1,0),f-vec2(1,0)),u.x),mix(pull(i+vec2(0,1),f-vec2(0,1)),pull(i+1.,f-1.),u.x),u.y);}
`;

// a picture by its number, from its left bottom corner: 0 is the photo, -1 the second one, and the others were drawn before
const PHOTOS = `uniform sampler2D photo,photo2;uniform vec2 photo_fit,photo2_fit;uniform float photo_lod,photo2_lod;uniform sampler2DArray pictures;
vec3 picture(float n,vec2 q){return n<-.5?textureLod(photo2,(q-.5)*photo2_fit+.5,photo2_lod).rgb:n<.5?textureLod(photo,(q-.5)*photo_fit+.5,photo_lod).rgb:textureLod(pictures,vec3(q,n-1.),0.).rgb;}`;

// everything the gene code in the catalogue may call. A power of a negative number has no defined value: never write one
const LIBRARY = `
uniform float unit;     // the size of a pixel, in places
uniform vec2 extent;    // half the image, in places
${PHOTOS}
${COLOUR}${NOISE}
vec4 oklab4(vec3 lab){return vec4(from_lab(lab),1.);}
vec3 oklab_mix(vec3 a,vec3 b,float t){return from_lab(mix(to_lab(a),to_lab(b),t));}
// beyond its ends the scale folds back, so there is never a hard edge
vec4 palette(float t,vec4 a,vec4 b,vec4 c){t=1.-abs(mod(t,2.)-1.);t*=2.;vec3 m=to_lab(b.rgb);return oklab4(t<1.?mix(to_lab(a.rgb),m,smoothstep(0.,1.,t)):mix(m,to_lab(c.rgb),smoothstep(0.,1.,t-1.)));}
vec3 hueturn(vec3 c,float t){vec3 l=to_lab(c);float a=6.2831853*t;return from_lab(vec3(l.x,mat2(cos(a),sin(a),-sin(a),cos(a))*l.yz));}
vec4 look(float n,vec2 p){vec2 q=p/extent;return vec4(picture(n,q*.5+.5),1.);}
// the whole numbers keep the compiler from adding the place to seed*91.73 before the mod, where it would lose its fine
// detail and leave streaks: Chrome did so for some seeds, and only from the second visit on
vec2 away(vec2 p,float seed){ivec2 far=ivec2(vec2(mod(seed*37.17,211.),mod(seed*91.73,197.))*128.);return clamp(p,-1e4,1e4)+vec2(far)/128.;}
float fbm(vec2 p,float seed){p=away(p,seed);float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*soft(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.4;}return smoothstep(.16,.64,s);}
float ridged(vec2 p,float seed){p=away(p,seed);float s=0.,a=.55,w=1.;for(int i=0;i<5;i++){float r=1.-abs(2.*soft(p)-1.);r*=r;s+=a*r*w;w=clamp(r*1.6,0.,1.);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.42;}return clamp(s,0.,1.);}
vec2 cells(vec2 p,float seed){p=away(p,seed);vec2 i=floor(p),d=vec2(9.);for(int x=-1;x<2;x++)for(int y=-1;y<2;y++){vec2 g=i+vec2(x,y);float e=length(g+.15+.7*vec2(hash(g),hash(g+91.))-p);if(e<d.x)d=vec2(e,d.x);else if(e<d.y)d.y=e;}return d;}
float shell(vec2 p,float growth,float ribs,float arms){float r=length(p)+1e-4,a=atan(p.y,p.x),w=fract((log(r)*growth+a*floor(arms+.5))/6.2831853);
 return clamp(2.*sqrt(max(0.,w*(1.-w)))*(.75+.18*sin(a*floor(ribs)+3.*sin(w*6.))),0.,1.);}
// Seeds set one after another at a constant angle, each a little farther out and larger than the last. Those near a place
// are few among all that lie at its distance, so only the turns that bring one close are looked at.
float seeds(vec2 p,float many,float turn,float open){const float E=.62;float r=length(p)*many;if(r>60.)return 0.;float a=atan(p.y,p.x)/6.2831853,at=pow(r+1e-4,1./E),v=0.;turn/=360.;
 int reach=int(ceil(sqrt(6.2831853*max(at,1.)/E)*(.8+.55*open)))+1,from=int(at);
 for(int j=-reach;j<=reach;j++){int n=from+j;if(n<0)continue;float k=float(n)+.5,out_=pow(k,E),size=sqrt(6.2831853*out_*out_*E/k)*.5,d=(a-fract(k*turn));d-=floor(d+.5);d*=6.2831853;
  float side=2.*sin(.5*d)*sqrt(r*out_)/size,along=(r-out_)/size,l=length(vec2(side,(along-.45*open)/(1.+.5*open)));if(l>1.45)continue;
  v=max(v,mix(sqrt(max(0.,1.15-l*l*.8))*.93,(.55+.24*along)*smoothstep(1.25,.95,l),open));}
 return clamp(v,0.,1.);}
// Pigment is laid only along the growing edge of a shell, so its pattern is a record of time. Waves start at points of the
// edge, run both ways and end where they meet: each is seen as a zigzag, which here is the time of first arrival.
float chevrons(vec2 p,float many,float steep,float seed){p=away(p*many,seed);p+=.35*(vec2(soft(p*.8),soft(p*.8+37.))-.5);float x=floor(p.x),y=floor(p.y),last=-1e9,next=1e9;
 for(int k=-4;k<2;k++){float t=1e9;for(int i=-3;i<4;i++){vec2 g=vec2(x+float(i),y+float(k));t=min(t,g.y+.7*min(steep,1.)*hash(g)+abs(p.x-g.x-.1-.8*hash(g+91.))*steep*(.7+.6*hash(g+17.)));}
  if(t<=p.y)last=max(last,t);else next=min(next,t);}
 return clamp((p.y-last)/max(next-last,.02),0.,1.);}
// Where the pigment stops for a while a triangle stays clear, wider as long as it lasts. The large lie over the small.
float tents(vec2 p,float many,float seed){float v=.12;
 for(int o=2;o>=0;o--){vec2 q=away(p*many*exp2(float(o)),seed+float(o)*7.);q.x+=.3*(soft(q*1.3)-.5);vec2 i=floor(q);float top=-1.;float laid=v;
  for(int x=-2;x<3;x++)for(int y=0;y<3;y++){vec2 g=i+vec2(x,y);if(hash(g+5.)>.88)continue;float high=.7+hash(g+53.),d=g.y+hash(g)-q.y,wide=d*(.5+.35*hash(g+29.)),s=abs(q.x-g.x-.1-.8*hash(g+91.));
   float in_=min((wide-s)*1.2,high*(1.-.18*s*s/max(wide*wide,1e-3))-d),rank=hash(g+71.);if(in_>0.&&rank>top){top=rank;laid=smoothstep(.0,.1,in_)*(.6+.4*hash(g+13.)-.25*d/high);}}
  v=laid;}
 return clamp(v,0.,1.);}
float luma(vec3 c){return dot(c,vec3(.299,.587,.114));}
vec3 expose(vec3 c,float stops){vec3 v=c*c*exp2(stops);return sqrt(v/(1.+v*max(0.,1.-exp2(-stops))));}
vec3 contrast(vec3 c,float k){c=clamp(c,0.,1.);return mix(.5*pow(2.*c+1e-5,vec3(k)),1.-.5*pow(max(2.-2.*c,0.)+1e-5,vec3(k)),step(.5,c));}
vec3 warmth(vec3 c,float w){vec3 v=c*vec3(1.+.32*w,1.+.02*w,1.-.36*w);return clamp(v*luma(c)/max(luma(v),1e-4),0.,1.);}
vec3 splittone(vec3 c,vec3 shadows,vec3 lights,float much){float l=luma(c);return clamp(c+much*((shadows-luma(shadows))*(1.-l)+(lights-luma(lights))*l),0.,1.);}
vec3 solarize(vec3 c,float at){return mix(c/at,(1.-c)/(1.-at),step(at,c));}
float julia(vec2 z,float a,float ring){float t=mix(3.1,.35,(a+.82)/1.16);vec2 c=1.035*(vec2(cos(t),sin(t))*.5-vec2(cos(2.*t),sin(2.*t))*.25);float d=9.;
 z=clamp(z,-9.,9.)*1.15;for(int i=0;i<60;i++){z=vec2(z.x*z.x-z.y*z.y,2.*z.x*z.y)+c;d=min(d,abs(length(z)-ring));if(dot(z,z)>30.)break;}return pow(clamp(d*1.6,0.,1.),.4);}
// the shape is off centre, and its outline wanders: lobes and bays rather than a disc
float island(vec2 p,float size,float seed){vec2 c=.45*(vec2(hash(vec2(seed,3.)),hash(vec2(seed,8.)))-.5),q=p-c;float edge=size*(.95+1.5*(soft(away(q*1.7,seed))-.5)+.35*(soft(away(q*4.3,seed+5.))-.5));return smoothstep(edge+.035,edge-.035,length(q));}
float horizon(vec2 p,float height,float seed){return smoothstep(.03,-.03,p.y-height-.7*(fbm(vec2(p.x*.9,.5),seed)-.5));}
vec2 rot(vec2 p,float a){return mat2(cos(a),-sin(a),sin(a),cos(a))*p;}
// the nearest of many centres: the place is measured from it, turned, resized and sometimes mirrored
vec2 scatter(vec2 p,float many,float seed){p=away(p*many,seed);vec2 i=floor(p),q=vec2(9.),c=i;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++){vec2 g=i+vec2(x,y),e=p-g-.15-.7*vec2(hash(g),hash(g+91.));if(dot(e,e)<dot(q,q)){q=e;c=g;}}
 q=rot(q,6.2831853*hash(c+17.))*(1.+1.2*hash(c+37.));return hash(c+53.)<.5?q:vec2(-q.x,q.y);}
vec2 petals(vec2 p,float n){float k=6.2831853/n,a=abs(mod(atan(p.y,p.x)+1.5707963,k)-.5*k);return length(p)*vec2(cos(a),sin(a));}
vec2 slope(float v){vec2 g=vec2(dFdx(v),dFdy(v))/unit;return g/(1.+.22*length(g));}
float relief(float h,float s,float from){vec3 n=normalize(vec3(-slope(h)*s*.55,1.)),l=normalize(vec3(cos(from),sin(from),1.1));float d=max(dot(n,l),0.);return clamp(.12+.95*d+.5*pow(d,24.)-.1,0.,1.3);}
float ink(float h,float n){float v=h*n,w=length(vec2(dFdx(v),dFdy(v)))/unit*.011+1e-4,f=min(fract(v),1.-fract(v));return mix(smoothstep(w*.45,w,f),1.,smoothstep(.12,.34,w));}
float near(vec2 p){return 1.-smoothstep(1.,9.,dot(p,p));}
vec4 sane(vec4 v){return any(isnan(v))||any(isinf(v))?vec4(0.):clamp(v,-1e4,1e4);}
vec4 done(vec4 v){return vec4(clamp(v.rgb,0.,1.),1.);}
`;

/** The code of every operation. `lit` brings the three parts of an image together. */
const CODES: Record<string, string> = {
  ...Object.fromEntries(Object.entries(GENES).flatMap(([name, g]) => (g.glsl.length > 1 ? [[name, g.glsl]] : []))),
  ...Object.fromEntries(Object.entries(GENES).flatMap(([name, g]) => (g.colours ? [[`${name}>colour`, g.colours]] : []))),
  ...CONVERT,
  // for how many steps a move that is made again has not flown away
  near: 'N(near(a.xy))',
  still_near: 'N(b.x+near(a.xy))',
  lit: 'vec4(oklab_mix(a.rgb*min(.18+.95*b.x,1.),vec3(1.),clamp(b.x-.95,0.,.35)),1.)',
};
const NUMBERS = new Map(['constant', ...Object.keys(CODES)].map((name, i) => [name, i]));

export const REGISTERS = 24;
export const LONGEST = 220;

const VARIABLES = 'abcd';

/** One shader that runs any program, read from a texture: one row for each, two texels for each operation. */
export const ANY_PROGRAM = `${HEAD}uniform sampler2D programs;in vec2 uv;flat in int program;out vec4 result;${LIBRARY}
void main(){vec4 r[${REGISTERS}];r[0]=vec4((uv*2.-1.)*extent,0.,1.);
 for(int i=0;i<${LONGEST};i++){vec4 s=texelFetch(programs,ivec2(2*i,program),0),t=texelFetch(programs,ivec2(2*i+1,program),0);
  int code=int(s.x),to=int(s.y);if(code<0){result=done(r[to]);return;}
  if(code==0){r[to]=t;continue;}
  vec2 p=r[int(s.z)].xy;vec4 a=r[int(t.x)],b=r[int(t.y)],c=r[int(t.z)],d=r[int(t.w)],v=vec4(0.);
  switch(code){
${Object.entries(CODES).map(([name, glsl]) => `   case ${NUMBERS.get(name)}:v=${glsl};break;`).join('\n')}
  }
  r[to]=sane(v);}
 result=vec4(1.,0.,1.,1.);}`;

/** The number of a picture among those of many images, where the pictures of each start at `first`. The photos are everyone's. */
export const numbered = (picture: number, first: number): number => (picture > 0 ? picture + first : picture);

/** A constant as the shader wants it. */
const constant = ({ constant, picture }: Op, first: number): Vec4 | undefined => (picture ? (constant!.map((v) => numbered(v, first)) as Vec4) : constant);

/** The program as numbers for the shader above, or null if it needs too much room. `first` is where its pictures start. */
export function encode({ ops, out }: Program, first: number): Float32Array | null {
  if (ops.length > LONGEST) return null;
  const last = ops.map((_, i) => i);
  ops.forEach((op, i) => [op.place, ...op.args].forEach((id) => (last[id] = i)));
  last[out] = Infinity;
  const free = Array.from({ length: REGISTERS }, (_, i) => REGISTERS - 1 - i);
  const register: number[] = [];
  const data = new Float32Array(LONGEST * 8);
  let n = 0;
  for (const [i, op] of ops.entries()) {
    // what is read here for the last time gives up its register only afterwards
    const to = free.pop();
    if (to === undefined) return null;
    register[i] = to;
    if (i > 0) {
      const c = op.constant;
      data.set([NUMBERS.get(op.code)!, to, register[op.place]!, 0], n);
      data.set(c ? constant(op, first)! : [0, 1, 2, 3].map((k) => register[op.args[k] ?? op.place]!), n + 4);
      n += 8;
    }
    for (const id of new Set([i, op.place, ...op.args])) if (last[id]! <= i && !(id === i && i === 0)) free.push(register[id]!);
  }
  if (n + 8 > data.length) return null;
  data.set([-1, register[out]!], n);
  return data;
}

/** A shader for one program. Its constants stay outside, so a nudged child can use its parent's shader. */
export function ownShader({ ops, out }: Program): string {
  let count = 0;
  const lines = ops.slice(1).map((op, i) => {
    if (op.constant) return `vec4 v${i + 1}=k[${count++}];`;
    const args = op.args.map((id, k) => `${VARIABLES[k]}=v${id}`);
    return `vec4 v${i + 1};{vec2 p=v${op.place}.xy;${args.length ? `vec4 ${args.join(',')};` : ''}v${i + 1}=sane(${CODES[op.code]});}`;
  });
  return `${HEAD}uniform vec2 pixels,corner;uniform vec4 k[${Math.max(1, count)}];out vec4 result;${LIBRARY}
void main(){vec4 v0=vec4(((gl_FragCoord.xy-corner)/pixels*2.-1.)*extent,0.,1.);
${lines.join('\n')}
result=done(v${out});}`;
}

export const constants = ({ ops }: Program, first: number): Float32Array =>
  Float32Array.from(ops.flatMap((op) => constant(op, first) ?? []));

// ---- pictures made from pictures

const SOURCE = `uniform vec2 pixels,extent;${PHOTOS}uniform float source;out vec4 result;
vec3 look(vec2 q){return picture(source,q);}
`;
/** One direction of a soft blur. The second time it reads what the first one drew. */
const BLUR = `${HEAD}${SOURCE}uniform vec2 along;uniform sampler2D half_done;uniform bool second;
void main(){vec2 q=gl_FragCoord.xy/pixels;vec3 s=vec3(0.);float w=0.;for(int i=-10;i<=10;i++){float x=float(i)/10.,g=exp(-3.*x*x);vec2 o=q+along*x/extent;s+=g*(second?textureLod(half_done,o,0.).rgb:look(o));w+=g;}result=vec4(s/w,1.);}`;

const EDGES = `${HEAD}${SOURCE}
float l(vec2 q){return dot(look(q),vec3(.299,.587,.114));}
void main(){vec2 q=gl_FragCoord.xy/pixels,e=.006/extent;float a=l(q+e*vec2(-1,-1)),b=l(q+e*vec2(0,-1)),c=l(q+e*vec2(1,-1)),d=l(q+e*vec2(-1,0)),f=l(q+e*vec2(1,0)),g=l(q+e*vec2(-1,1)),h=l(q+e*vec2(0,1)),i=l(q+e);
 result=vec4(vec3(smoothstep(.04,.9,length(vec2(c+2.*f+i-a-2.*d-g,g+2.*h+i-a-2.*b-c)))),1.);}`;

// Which way the contours run at a place: across the change of lightness around it. Where nothing changes, a slow drift.
const CONTOURS = `${SOURCE}${NOISE}uniform float size,seed;
vec3 seen(vec2 p){return look(p/extent*.5+.5);}
float light(vec2 p){return dot(seen(p),vec3(.299,.587,.114));}
vec3 contour(vec2 p,float reach){vec2 g=vec2(0.);for(int i=0;i<8;i++){float a=.7853982*float(i);vec2 o=vec2(cos(a),sin(a));g+=o*light(p+o*reach);}
 float much=length(g)*.25,a=6.2831853*soft(p*1.3+seed);g=mix(.04*vec2(cos(a),sin(a)),g,smoothstep(.0,.05,much));return vec3(normalize(vec2(-g.y,g.x)+1e-5),much);}
`;

// Three coats, broad to fine. Each stroke lies along the contour at its own middle, in the colour found there; the
// finest are laid only where there is something to draw.
const STROKES = `${HEAD}${CONTOURS}
void main(){vec2 p=(gl_FragCoord.xy/pixels*2.-1.)*extent;float pixel=2.*extent.y/pixels.y;vec3 paint=seen(p);
 for(int coat=0;coat<3;coat++){float cell=size*(coat==0?2.2:coat==1?1.25:.65),top=-1.;vec3 laid=paint;float cover=0.;vec2 shift=vec2(float(coat)*17.+seed,seed*3.);
  for(int x=-1;x<2;x++)for(int y=-1;y<2;y++){vec2 g=floor(p/cell)+vec2(x,y),h=g+shift;vec2 c=(g+.5+.7*(vec2(hash(h),hash(h+41.))-.5))*cell;
   vec3 way=contour(c,cell*.55);if(coat==2&&way.z<.05)continue;
   float turn=.35*(hash(h+83.)-.5);vec2 d=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*way.xy,o=p-c;float u=dot(o,d)/cell,v=dot(o,vec2(-d.y,d.x))/cell+.12*u*u;
   float bristle=soft(vec2(v*15.,u*1.6)+h*7.),edge=pixel/cell+.05,a=smoothstep(.36+edge,.36-edge,abs(v)+.1*(bristle-.5))*smoothstep(1.02+edge,1.02-edge*3.,abs(u)+.5*(bristle-.5)),rank=hash(h+129.);
   if(a>.02&&rank>top){top=rank;cover=a;laid=clamp(seen(c)*(1.+.42*(bristle-.5)+.16*(hash(h+7.)-.5)),0.,1.);}}
  paint=mix(paint,laid,cover);}
 result=vec4(paint,1.);}`;

// Pen strokes along the contours, wider where it is dark, and none where it is light.
const ENGRAVING = `${HEAD}${CONTOURS}
void main(){vec2 p=(gl_FragCoord.xy/pixels*2.-1.)*extent;float pixel=2.*extent.y/pixels.y,here=light(p),paper=1.;
 for(int coat=0;coat<4;coat++){vec2 shift=vec2(float(coat)*17.+seed,seed*3.),start=vec2(coat&1,coat>>1)*.5;
  for(int x=-1;x<2;x++)for(int y=-1;y<2;y++){vec2 g=floor(p/size-start)+vec2(x,y),h=g+shift,c=(g+start+.5+.6*(vec2(hash(h),hash(h+41.))-.5))*size;
   float dark=smoothstep(.82,.12,mix(light(c),here,.6));if(dark<.03)continue;
   vec2 d=contour(c,size*.8).xy,o=p-c;float u=dot(o,d)/size,v=dot(o,vec2(-d.y,d.x))/size+.1*u*u,wide=.2*dark*(1.-u*u*.9)*(.8+.4*hash(h+83.)),edge=.6*pixel/size+.012;
   if(abs(u)<1.05)paper=min(paper,smoothstep(wide-edge,wide+edge,abs(v)));}}
 result=vec4(vec3(paper),1.);}`;

/** The shader of each way to make a picture from another. */
export const FROM_PICTURE = { blur: BLUR, edges: EDGES, strokes: STROKES, engraving: ENGRAVING };

// ---- growth, after McCabe 2010: at each point the scale with the least contrast wins, and takes a small step
// The state holds the value, a trace of which scales won, the value squared, and the steering.

export const GROWTH_SIZE = 256;
export const GROWTH_REACH = 1.8; // half its side, in places: wide enough for a 16:9 image

// each point starts from chance, with the steering averaged over the turns of a symmetry
const start = (turns: string, value: string): string => `${HEAD}uniform sampler2D steering;uniform float seed;uniform vec2 settings;out vec4 result;
float hash(uvec3 q){q*=uvec3(1597334673u,3812015801u,2798796415u);uint n=(q.x^q.y^q.z)*1597334673u;n^=n>>15;return float(n*2246822519u>>8)/16777216.;}
void main(){vec2 q=gl_FragCoord.xy/${GROWTH_SIZE}.;float v=hash(uvec3(uvec2(gl_FragCoord.xy),uint(seed)))*2.-1.,s=0.;int n=${turns};
 for(int i=0;i<n;i++){float a=6.2831853*float(i)/float(n);s+=dot(textureLod(steering,mat2(cos(a),-sin(a),sin(a),cos(a))*(q-.5)+.5,0.).rgb,vec3(1./3.));}
 ${value}result=vec4(v,.5,v*v,s/float(n));}`;

const STEP = `${HEAD}uniform sampler2D state;uniform vec2 settings;out vec4 result;
float around(vec2 q,float r){float l=max(0.,log2(r)-.4),s=2.*textureLod(state,q,l).x;for(int i=0;i<8;i++){float a=.7853982*float(i)+r;s+=textureLod(state,q+vec2(cos(a),sin(a))*r*.62/${GROWTH_SIZE}.,l).x;}return s*.1;}
void main(){vec2 q=gl_FragCoord.xy/${GROWTH_SIZE}.;vec4 here=textureLod(state,q,0.);float v=here.x;
`;

const GROWTH_STEP = `${STEP} int symmetry=int(settings.x);vec4 all=textureLod(state,q,16.);float sd=sqrt(max(all.z-all.x*all.x,1e-4));
 if(symmetry>1){float s=v;for(int i=1;i<symmetry;i++){float a=6.2831853*float(i)/float(symmetry);s+=textureLod(state,mat2(cos(a),-sin(a),sin(a),cos(a))*(q-.5)+.5,0.).x;}v=mix(v,s/float(symmetry),.35);}
 v=clamp((v-all.x)/(2.1*sd),-1.,1.);
 float wide=around(q,68.),least=1e9,move=0.,won=0.;
 for(int i=0;i<5;i++){float near=around(q,34./exp2(float(i))),d=near-wide,c=abs(d)*(.35+3.2*abs(clamp(here.w,0.,1.)*4.-float(i)));
  if(c<least){least=c;move=sign(d)*(.055-.0095*float(i));won=float(i)*.25;}wide=near;}
 v+=move;result=vec4(v,mix(here.y,won,.08),v*v,here.w);}`;

// the average over a disc, by enough points that the pattern does not follow the rows of pixels
const DISC = `float disc(vec2 q,float r,float turn){float l=max(0.,log2(r)-1.7),s=textureLod(state,q,l).x;for(int i=0;i<18;i++){bool far=i>5;float a=(far?.5235988:1.0471976)*float(i)+turn;s+=textureLod(state,q+vec2(cos(a),sin(a))*r*(far?.85:.45)/${GROWTH_SIZE}.,l).x;}return s/19.;}
void main(){`;
const TURING = STEP.replace('void main(){', DISC);

// What activates reaches near and what inhibits reaches further, after Turing 1952. The balance between them leads from
// spots through labyrinths to holes, and the steering shifts it from place to place.
const DIFFUSION_STEP = `${TURING} float d=disc(q,settings.y,.3)-disc(q,settings.y*2.1,.8),lean=settings.x*.75+(clamp(here.w,0.,1.)-.5)*1.6;
 v=mix(v,tanh(6.*d+lean),.45);result=vec4(v,here.y,v*v,here.w);}`;

// As above, but what activates reaches farther one way, and what inhibits the other way: along the contours of the steering,
// or turned from them. Where the steering is level there is no way to follow, and a labyrinth grows.
const STRIPES_STEP = `${STEP.replace('void main(){', `float disc(vec2 q,mat2 lie,float r,float turn){float l=max(0.,log2(r)-1.7),s=textureLod(state,q,l).x;for(int i=0;i<18;i++){bool far=i>5;float a=(far?.5235988:1.0471976)*float(i)+turn;s+=textureLod(state,q+lie*vec2(cos(a),sin(a))*r*(far?.85:.45)/${GROWTH_SIZE}.,l).x;}return s/19.;}
void main(){`)} float e=14./${GROWTH_SIZE}.;vec2 g=vec2(textureLod(state,q+vec2(e,0),3.5).w-textureLod(state,q-vec2(e,0),3.5).w,textureLod(state,q+vec2(0,e),3.5).w-textureLod(state,q-vec2(0,e),3.5).w);
 float much=smoothstep(.01,.06,length(g)),c=cos(settings.x),s=sin(settings.x);vec2 d=normalize(mat2(c,s,-s,c)*vec2(-g.y,g.x)+1e-6);
 mat2 turn=mat2(d,vec2(-d.y,d.x)),near=turn*mat2(1.+1.1*much,0.,0.,1.-.35*much),wide=turn*mat2(1.-.25*much,0.,0.,1.+.1*much);
 float w=disc(q,near,settings.y,.3)-disc(q,wide,settings.y*2.1,.8);v=mix(v,tanh(6.*w),.45);result=vec4(v,here.y,v*v,here.w);}`;

// The same two reaches, but nothing appears by itself: what is there spreads, and leaves room between its branches.
const REEF_STEP = `${TURING} float near=disc(q,settings.y,.3),wide=disc(q,settings.y*2.3,.8);
 v=mix(v,tanh(6.*near-4.5*wide-.46+clamp(here.w,0.,1.)*.3),.9);result=vec4(v,here.y,v*v,here.w);}`;
const REEF_SEEDS = `float near=1e9;for(int i=0;i<int(settings.x);i++){vec2 c=vec2(hash(uvec3(uint(i),7u,uint(seed))),hash(uvec3(uint(i),8u,uint(seed))))*.5+.25;near=min(near,length(q-c)*${GROWTH_SIZE}.);}
 v=near<settings.y*1.6+v*2.?1.:-1.;`;

export const LAWS: Record<Law, { start: string; step: string; steps: number }> = {
  growth: { start: start('max(int(settings.x),1)', ''), step: GROWTH_STEP, steps: 64 },
  diffusion: { start: start('1', 'v*=.4;'), step: DIFFUSION_STEP, steps: 56 },
  stripes: { start: start('1', 'v*=.4;'), step: STRIPES_STEP, steps: 90 },
  reef: { start: start('1', REEF_SEEDS), step: REEF_STEP, steps: 200 },
};

/** The grown tissue, enlarged smoothly. */
export const GROWTH_SHOW = `${HEAD}uniform sampler2D state;uniform vec2 pixels,extent;out vec4 result;
vec4 w(float t){return vec4(1.-t*(3.-t*(3.-t)),4.-t*t*(6.-3.*t),1.+t*(3.+t*(3.-3.*t)),t*t*t)/6.;}
void main(){vec2 q=((gl_FragCoord.xy/pixels*2.-1.)*extent/${GROWTH_REACH.toFixed(1)}*.5+.5)*${GROWTH_SIZE}.-.5,f=fract(q);ivec2 i=ivec2(floor(q));vec4 x=w(f.x),y=w(f.y),all=textureLod(state,vec2(.5),16.);float v=0.;
 for(int a=0;a<4;a++)for(int b=0;b<4;b++)v+=x[a]*y[b]*texelFetch(state,(i+ivec2(a-1,b-1)+${GROWTH_SIZE})%${GROWTH_SIZE},0).x;
 result=vec4(vec3(clamp((v-all.x)/(4.2*sqrt(max(all.z-all.x*all.x,1e-4)))+.5,0.,1.)),1.);}`;
