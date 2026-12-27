// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Creatures look drawn: light falls on them in three flat tones, with pen lines in the shade, and nothing on them shines.
import type * as THREE from 'three';

/** To be put before `opaque_fragment`, in a material lit by a sun and a sky. `at` numbers the pen lines, wherever they
 * are wanted. The tones are shares of the brightest light there is, so that they fall alike by day and by night, and
 * keep its colour. */
const tones = (at: string): string => `{const vec3 seen=vec3(.2126,.7152,.0722);vec3 most=vec3(.02);
#if NUM_DIR_LIGHTS>0
 most+=directionalLights[0].color*RECIPROCAL_PI;
#endif
#if NUM_HEMI_LIGHTS>0
 most+=hemisphereLights[0].skyColor*RECIPROCAL_PI;
#endif
 float lit=dot(outgoingLight,seen)/max(dot(diffuseColor.rgb*most,seen),.004),soft=max(fwidth(lit),.015);
 float half_lit=smoothstep(.25-soft,.25+soft,lit),full_lit=smoothstep(.53-soft,.53+soft,lit);
 vec3 tone=mix(mix(vec3(.31,.28,.44),vec3(.56,.53,.62),half_lit),vec3(.8),full_lit);
 float at=${at},fine=fwidth(at),pen=1.-smoothstep(.13-fine*.5,.13+fine,abs(fract(at)-.5));
 pen*=(1.-smoothstep(.3,.6,fine))*(1.-full_lit)*mix(.34,.16,half_lit); // too fine to be seen, they would shimmer
 outgoingLight=diffuseColor.rgb*most*tone*(1.-pen);}
#include <opaque_fragment>`;

/** Pen lines across a body, from `rest_p`, where each point of it is at rest, and `whole`, its size. */
export const PEN = '(rest_p.z+rest_p.y*.8)/whole*68.';

/** Has a material drawn so. */
export function drawn(s: Pick<THREE.WebGLProgramParametersWithUniforms, 'fragmentShader'>, at = '0.'): void {
  s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', tones(at));
}

/** The pupils an eye can have, in the order of the gene: upright, as those who hunt by stealth; level, as those who
 * watch all around; or wide open, a dark
 * bead in a thin ring. */
export const PUPILS = ['slit', 'bar', 'bead'] as const;

/** `iris(p, kind)`: the colour of an eye at `p`, a point of a ball that looks along -z. */
export const IRIS = `vec3 iris(vec3 p,float kind){
 float out_=-p.z,soft=max(fwidth(out_),.004);vec3 edge=vec3(.012,.007,.021),dark=vec3(.002,.002,.005);
 if(kind>1.5)return mix(edge,mix(vec3(.5,.15,.03),dark,smoothstep(.62-soft,.62+soft,out_)),smoothstep(.4-soft,.4+soft,out_));
 float across=abs(kind>.5?p.y:p.x),along=clamp((out_-.45)/.55,0.,1.),wide=.17*sqrt(along)+.03,w=max(fwidth(across),.004);
 vec3 c=kind>.5?vec3(.48,.43,.07):vec3(.58,.18,.025);
 c*=mix(.62,1.12,smoothstep(.45,.95,out_)); // darker towards its edge
 c=mix(dark,c,smoothstep(wide-w,wide+w,across));
 return mix(edge,c,smoothstep(.5-soft,.5+soft,out_));}`;
