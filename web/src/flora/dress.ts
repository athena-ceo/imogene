// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The colours of a plant: five, by what each point belongs to, with the veins and edges that are too fine to be grown.
import { type Dress, painted } from '../rooted/stand';
import type { Plant } from './genome';

export const dry = ({ colours: { bark, leaf, young, petal, heart }, genes: { guard } }: Plant): Dress => ({
  key: 'flora',
  uniforms: { bark: painted(bark), leaf: painted(leaf), young: painted(young), petal: painted(petal), heart: painted(heart), bitter: { value: guard.bitter }, tough: { value: guard.tough } },
  head: 'uniform vec3 bark,leaf,young,petal,heart;uniform float bitter,tough;',
  colour: `float organ=floor(seen_look.x),t=fract(seen_look.x),m=seen_look.y,x=abs(m*2.-1.),fx=fwidth(x),ft=fwidth(t);
vec3 c;
if(organ<.5){c=mix(bark,mix(leaf,bark,.18),smoothstep(.4,.85,t));
 if(m>.001)c*=.68+.38*smoothstep(.15,.9,m);
 else{float ring=rest_p.y*9.+1.1*sin(rest_p.x*13.)+sin(rest_p.z*11.),w=fwidth(ring);c*=1.-.3*(1.-smoothstep(.3,.45,t))*(1.-smoothstep(.06,.12+w,abs(fract(ring)-.5)))*(1.-smoothstep(.3,.8,w));}}
else if(organ<1.5||organ>4.5){c=mix(leaf,young,smoothstep(.35,1.,t)*.8);
 if(organ<1.5){float v=t*9.-x*1.3,w=fwidth(v);
  float mid=1.-smoothstep(.05,.09+fx,x),side=(1.-smoothstep(.07,.12+w,abs(fract(v)-.5)))*smoothstep(1.,.75,x);
  c=mix(c,mix(young,vec3(1.),.25),max(mid*.75*(1.-smoothstep(.25,.7,fx)),side*.34*(1.-smoothstep(.25,.6,w))));
  c=mix(c,vec3(.62,.05,.12),bitter*.85*smoothstep(.62-.3*bitter,.95,x+.25*t));}
 else c=mix(c,vec3(.62,.05,.12),bitter*.8*smoothstep(.7,1.,t));
 c=mix(c,mix(c,vec3(.55,.75,.78),.55),tough*.5);}
else if(organ<2.5){c=mix(mix(heart,petal,.35),petal,smoothstep(.02,.42,t));
 float line=m*9.,w=fwidth(line);c*=1.-.2*(1.-smoothstep(.1,.2+w,abs(fract(line)-.5)))*(1.-smoothstep(.3,.7,w))*smoothstep(.95,.2,t);
 c=mix(c,mix(petal,vec3(1.),.45),smoothstep(.55,1.,t)*.6);c=mix(c,sqrt(c),.28);}
else if(organ<3.5)c=heart*mix(.42,1.15,t);
else c=mix(mix(bark,vec3(.95,.85,.6),.6),vec3(.45,.1,.08),smoothstep(.55,.95,t));
diffuseColor.rgb=c;`,
});
