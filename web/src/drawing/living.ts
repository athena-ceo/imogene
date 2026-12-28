// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Draws one image moment by moment. Its tissue goes on growing, where that of a still image is grown once and kept.
import { Engine } from './engine';
import type { Law, Pass, Program, Tree } from './plan';
import * as S from './shaders';

/** How fast tissue lives: steps of its law in a second, and how much the ground under it is stirred. */
export type Life = { ticks: number; stir: number };
/** Tissue between two steps: the one before, the one after, and what is seen in between. */
type Tissue = { now: WebGLTexture; before: WebGLTexture; spare: WebGLTexture; seen: WebGLTexture; steering: WebGLTexture; ticks: number; from: number };
type Growth = Extract<Pass, { kind: 'growth' }>;

const SIZE = S.GROWTH_SIZE;
const AREA = { width: SIZE, height: SIZE };
const LATE = 8; // steps that are caught up with; after more than that, as when the page was hidden, it goes on from there
const HEAD = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
`;

// Before each step, the ground flows a little and the steering is what it has become.
const TEND = `${HEAD}uniform sampler2D state,steering;uniform float turns,stir,t,dt;out vec4 result;
void main(){vec2 q=gl_FragCoord.xy/${SIZE}.,m=6.2831853*q;float w=0.;int n=int(max(turns,1.));
 vec2 flow=vec2(cos(m.y+.23*t)+.6*cos(2.*m.y-m.x+.31*t+1.),-cos(m.x-.19*t+2.)+.3*cos(2.*m.y-m.x+.31*t+1.));
 vec4 s=textureLod(state,q-dt*stir*flow,0.);
 for(int i=0;i<n;i++){float a=6.2831853*float(i)/float(n);w+=dot(textureLod(steering,mat2(cos(a),-sin(a),sin(a),cos(a))*(q-.5)+.5,0.).rgb,vec3(1./3.));}
 result=vec4(s.xy,s.x*s.x,w/float(n));}`;

// What is seen between two steps, so that it moves smoothly at any speed.
const BETWEEN = `${HEAD}uniform sampler2D now,before;uniform float part;out vec4 result;
void main(){ivec2 i=ivec2(gl_FragCoord.xy);float v=mix(texelFetch(before,i,0).x,texelFetch(now,i,0).x,part);result=vec4(v,0.,v*v,0.);}`;

export class LivingEngine extends Engine {
  private tissues: Tissue[] = [];
  private seconds = 0;
  private life: Life = { ticks: 10, stir: 0 };
  private count = 0;

  constructor() {
    super(true);
  }

  /** The image after so many seconds, over the whole canvas. */
  moment(tree: Tree, seconds: number, life: Life, width: number, height: number): void {
    Object.assign(this, { seconds, life, count: 0 });
    this.large(tree, width, height);
  }

  /** Let go of the image's tissue, before another image or to begin again. */
  settle(): void {
    for (const t of this.tissues) for (const x of [t.now, t.before, t.spare, t.seen, t.steering]) this.gl.deleteTexture(x);
    this.tissues = [];
  }

  protected override grow(pass: Growth, first: number): WebGLTexture {
    const { gl } = this;
    const { ticks } = this.life;
    const settings = [...pass.settings, 0].slice(0, 2);
    const place = this.count++;
    const tissue = (this.tissues[place] ??= this.born(pass, settings, first));
    const due = (this.seconds - tissue.from) * ticks;
    if (due - tissue.ticks > LATE) tissue.from += (due - tissue.ticks - 1) / ticks;
    const at = (this.seconds - tissue.from) * ticks;
    if (tissue.ticks < at) this.steer(tissue.steering, pass.program, first);
    for (; tissue.ticks < at; tissue.ticks++) this.tick(tissue, pass.law, settings, this.life.stir);
    const between = this.shader(S.VERTEX, BETWEEN);
    this.target(tissue.seen, AREA);
    this.set(between, { part: 1 - (tissue.ticks - at) });
    this.read2D(between, 'before', tissue.before, 3);
    this.read2D(between, 'now', tissue.now, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindTexture(gl.TEXTURE_2D, tissue.seen);
    gl.generateMipmap(gl.TEXTURE_2D);
    return tissue.seen;
  }

  /** Tissue as it is in the still image. */
  private born(pass: Growth, settings: number[], first: number): Tissue {
    const { gl } = this;
    const law = S.LAWS[pass.law];
    const [now, before, spare, seen] = [0, 1, 2, 3].map(() => this.ground(gl.RGBA16F, true)) as [WebGLTexture, WebGLTexture, WebGLTexture, WebGLTexture];
    const tissue: Tissue = { now, before, spare, seen, steering: this.ground(gl.RGBA8, false), ticks: 0, from: this.seconds };
    this.steer(tissue.steering, pass.program, first);
    const start = this.shader(S.VERTEX, law.start);
    this.target(now, AREA);
    this.set(start, { seed: pass.seed, settings });
    this.read2D(start, 'steering', tissue.steering, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    for (let i = 0; i < law.steps; i++) this.step(tissue, tissue.now, pass.law, settings);
    return tissue;
  }

  private steer(steering: WebGLTexture, program: Program, first: number): void {
    this.target(steering, AREA);
    this.run(program, first, AREA, true, S.GROWTH_REACH);
  }

  private tick(tissue: Tissue, law: Law, settings: number[], stir: number): void {
    const { gl } = this;
    const { ticks } = this.life;
    const tend = this.shader(S.VERTEX, TEND);
    this.target(tissue.spare, AREA);
    this.set(tend, { turns: law === 'growth' ? settings[0]! : 1, stir, t: tissue.ticks / ticks, dt: 1 / ticks });
    this.read2D(tend, 'steering', tissue.steering, 3);
    this.read2D(tend, 'state', tissue.now, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.step(tissue, tissue.spare, law, settings);
  }

  /** One step of its law, as in the still image, from a state that was tended or not. */
  private step(tissue: Tissue, state: WebGLTexture, law: Law, settings: number[]): void {
    const { gl } = this;
    const step = this.shader(S.VERTEX, S.LAWS[law].step);
    this.set(step, { settings });
    this.read2D(step, 'state', state, 0);
    gl.generateMipmap(gl.TEXTURE_2D);
    // the oldest state gives its place to the newest
    this.target(tissue.before, AREA);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    [tissue.now, tissue.before] = [tissue.before, tissue.now];
  }
}
