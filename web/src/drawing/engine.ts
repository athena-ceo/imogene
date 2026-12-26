// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Draws expressions with the visitor's graphics card.
import { type Pass, plan, type Plan, type Program, type Tree } from './plan';
import * as S from './shaders';

type Shader = { id: WebGLProgram; at: (name: string) => WebGLUniformLocation | null };
type Values = Record<string, number | number[] | Float32Array>;
type Frame = { width: number; height: number };
export type Photo = ImageBitmap | HTMLCanvasElement | HTMLImageElement;

const SHADERS_KEPT = 150;
const GROWTHS_KEPT = 24;
const LARGEST_PICTURE = 1024; // pictures inside an expression are drawn no larger than this

export class Engine {
  readonly canvas = document.createElement('canvas');
  protected gl: WebGL2RenderingContext;
  private shaders = new Map<string, Shader>();
  private growths = new Map<string, WebGLTexture>();
  private frame: WebGLFramebuffer;
  private programs: WebGLTexture;
  private photos: ({ texture: WebGLTexture } & Frame)[];
  private two = false; // whether there is a second photo
  private changes = 0; // how many times the photos were changed
  private pictures: { texture: WebGLTexture; scratch: [WebGLTexture, WebGLTexture]; layers: number } & Frame;

  /** Fine pictures show no steps where light moves slowly over a soft shape. They take twice the room. */
  constructor(private fine = false) {
    const gl = this.canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true });
    if (!gl) throw new Error('WebGL 2 is not available');
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('This graphics card cannot grow tissue');
    gl.getExtension('KHR_parallel_shader_compile');
    this.gl = gl;
    gl.bindVertexArray(gl.createVertexArray());
    this.frame = gl.createFramebuffer();
    this.programs = this.texture(gl.TEXTURE_2D, gl.NEAREST);
    this.photos = [0, 1].map(() => {
      const texture = this.texture(gl.TEXTURE_2D, gl.LINEAR, gl.MIRRORED_REPEAT);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128, 128, 128, 255]));
      return { texture, width: 1, height: 1 };
    });
    this.pictures = this.room(2, 2, 1);
  }

  /** The photo that images are made from, and a second one if there are two. Without it, the first stands in for it. */
  setPhotos(photos: Photo[]): void {
    const { gl } = this;
    photos.slice(0, 2).forEach((photo, i) => {
      gl.bindTexture(gl.TEXTURE_2D, this.photos[i]!.texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, photo);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      Object.assign(this.photos[i]!, { width: photo.width, height: photo.height });
    });
    this.two = photos.length > 1;
    this.changes++;
  }

  /** Draw many expressions at once, side by side on the canvas, without preparing any of them. Each side must be even. */
  sheet(trees: Tree[], width: number, height: number, columns: number): void {
    const { gl } = this;
    const plans = trees.map(plan);
    const first: number[] = [];
    let layers = 0;
    for (const p of plans) {
      first.push(layers);
      layers += p.passes.length;
    }
    this.drawPictures(plans, first, layers, { width, height });
    const rows = Math.ceil(trees.length / columns);
    this.target(null, { width: width * columns, height: height * rows });
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    this.runMany(plans.map((p) => p.main), first, { width, height }, columns, rows);
  }

  /** The pixels of a sheet, tile by tile, each from its bottom row up. */
  read(count: number, width: number, height: number, columns: number): Uint8Array[] {
    const { gl } = this;
    const whole = new Uint8Array(this.canvas.width * this.canvas.height * 4);
    gl.readPixels(0, 0, this.canvas.width, this.canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, whole);
    return Array.from({ length: count }, (_, i) => {
      const tile = new Uint8Array(width * height * 4);
      const start = (Math.floor(i / columns) * height * this.canvas.width + (i % columns) * width) * 4;
      for (let y = 0; y < height; y++) {
        const at = start + y * this.canvas.width * 4;
        tile.set(whole.subarray(at, at + width * 4), y * width * 4);
      }
      return tile;
    });
  }

  /** Draw one expression over the whole canvas with a shader of its own: slower to prepare, faster for a large image. */
  large(tree: Tree, width: number, height: number): void {
    const p = plan(tree);
    this.drawPictures([p], [0], p.passes.length, { width, height }, true);
    this.target(null, { width, height });
    this.runOne(p.main, 0, { width, height });
  }

  /** Prepare the shaders of some expressions side by side, without holding up the page. */
  async prepare(trees: Tree[]): Promise<void> {
    const { gl } = this;
    const waiting = [
      ...new Set(
        trees
          .map(plan)
          .flatMap((p) => [p.main, ...p.passes.flatMap((x) => (x.kind === 'draw' ? [x.program] : []))])
          .map(S.ownShader),
      ),
    ]
      .filter((source) => !this.shaders.has(source))
      .map((source) => ({ source, id: this.start(S.VERTEX, source) }));
    const COMPLETION_STATUS = 0x91b1;
    const parallel = gl.getExtension('KHR_parallel_shader_compile');
    for (const w of waiting) {
      while (parallel && !gl.getProgramParameter(w.id, COMPLETION_STATUS)) await new Promise((r) => setTimeout(r, 4));
      if (gl.isContextLost()) return; // given back meanwhile: there is nothing left to prepare
      if (this.shaders.has(w.source)) gl.deleteProgram(w.id);
      else this.finish(w.source, w.id);
    }
  }

  /** Give the graphics card back. Nothing can be drawn after that. */
  release(): void {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }

  // ---- pictures, drawn before the image that looks at them

  private drawPictures(plans: Plan[], first: number[], layers: number, size: Frame, own = false): void {
    if (!layers) return;
    const { gl } = this;
    const shrink = Math.min(1, LARGEST_PICTURE / Math.max(size.width, size.height));
    const width = Math.round(size.width * shrink);
    const height = Math.round(size.height * shrink);
    if (this.pictures.width !== width || this.pictures.height !== height || this.pictures.layers < layers) this.pictures = this.room(width, height, layers);
    const area = { width, height };
    plans.forEach((p, i) =>
      p.passes.forEach((pass, j) => {
        this.drawPicture(pass, first[i]!, area, own);
        // what was drawn is copied into its place, since a picture cannot be read while it is drawn on
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.pictures.texture);
        gl.copyTexSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, first[i]! + j, 0, 0, width, height);
      }),
    );
  }

  private drawPicture(pass: Pass, first: number, area: Frame, own: boolean): void {
    const { gl } = this;
    const [one, two] = this.pictures.scratch;
    if (pass.kind === 'draw') {
      this.target(one, area);
      this.run(pass.program, first, area, own);
    } else if (pass.kind === 'growth') {
      const grown = this.grow(pass, first);
      this.target(one, area);
      const s = this.shader(S.VERTEX, S.GROWTH_SHOW);
      this.set(s, { pixels: [area.width, area.height], extent: extent(area) });
      this.read2D(s, 'state', grown, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    } else {
      const s = this.shader(S.VERTEX, S.FROM_PICTURE[pass.kind]);
      const source = S.numbered(pass.source, first);
      const draw = (into: WebGLTexture, values: Values): void => {
        this.target(into, area);
        gl.useProgram(s.id);
        this.surroundings(s, area);
        this.set(s, { pixels: [area.width, area.height], source, ...values });
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      };
      if (pass.kind === 'edges') return draw(one, {});
      if (pass.kind !== 'blur') return draw(one, { size: pass.size, seed: pass.seed });
      // textures 0 to 2 and 4 are taken by the surroundings, 3 is for the half-done blur
      gl.useProgram(s.id);
      this.read2D(s, 'half_done', this.photos[0]!.texture, 3);
      draw(two, { along: [pass.radius / 2, 0], second: 0 });
      this.read2D(s, 'half_done', two, 3);
      draw(one, { along: [0, pass.radius / 2], second: 1 });
      this.read2D(s, 'half_done', this.photos[0]!.texture, 3);
    }
  }

  /** Tissue is always grown at one size, so that the small image and the large one are the same. */
  protected grow(pass: Extract<Pass, { kind: 'growth' }>, first: number): WebGLTexture {
    const { gl } = this;
    // steering that looks at the photo gives other tissue for another photo
    const key = `${pass.key}|${/"photo2?"/.test(pass.key) ? this.changes : ''}`;
    const known = this.growths.get(key);
    if (known) {
      this.growths.delete(key);
      this.growths.set(key, known);
      return known;
    }
    const area = { width: S.GROWTH_SIZE, height: S.GROWTH_SIZE };
    const steering = this.ground(gl.RGBA8, false);
    let [now, next] = [this.ground(gl.RGBA16F, true), this.ground(gl.RGBA16F, true)];
    this.target(steering, area);
    this.run(pass.program, first, area, false, S.GROWTH_REACH);

    const law = S.LAWS[pass.law];
    const settings = [...pass.settings, 0].slice(0, 2);
    const start = this.shader(S.VERTEX, law.start);
    this.target(now, area);
    this.set(start, { seed: pass.seed, settings });
    this.read2D(start, 'steering', steering, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const step = this.shader(S.VERTEX, law.step);
    this.set(step, { settings });
    const steps = law.steps;
    for (let i = 0; i <= steps; i++) {
      this.read2D(step, 'state', now, 0);
      gl.generateMipmap(gl.TEXTURE_2D);
      if (i === steps) break;
      this.target(next, area);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      [now, next] = [next, now];
    }
    gl.deleteTexture(next);
    gl.deleteTexture(steering);
    this.growths.set(key, now);
    if (this.growths.size > GROWTHS_KEPT) {
      const [oldest, texture] = this.growths.entries().next().value!;
      gl.deleteTexture(texture);
      this.growths.delete(oldest);
    }
    return now;
  }

  /** Room for tissue, or for what steers it; with levels, broad areas of it can be read at once. */
  protected ground(format: number, levels: boolean): WebGLTexture {
    const { gl } = this;
    const t = this.texture(gl.TEXTURE_2D, gl.LINEAR, gl.REPEAT);
    gl.texStorage2D(gl.TEXTURE_2D, levels ? Math.log2(S.GROWTH_SIZE) + 1 : 1, format, S.GROWTH_SIZE, S.GROWTH_SIZE);
    if (levels) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    return t;
  }

  // ---- running programs

  protected run(program: Program, first: number, area: Frame, own: boolean, reach?: number): void {
    if (own) this.runOne(program, first, area, reach);
    else this.runMany([program], [first], area, 1, 1, reach);
  }

  private runMany(programs: Program[], first: number[], area: Frame, columns: number, rows: number, reach?: number): void {
    const { gl } = this;
    const codes = programs.map((p, i) => S.encode(p, first[i]!));
    const data = new Float32Array(codes.length * S.LONGEST * 8);
    codes.forEach((c, i) => c && data.set(c, i * S.LONGEST * 8));
    const s = this.shader(S.TILE_VERTEX, S.ANY_PROGRAM);
    this.surroundings(s, area, reach);
    this.read2D(s, 'programs', this.programs, 2);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, S.LONGEST * 2, codes.length, 0, gl.RGBA, gl.FLOAT, data);
    this.set(s, { grid: [columns, rows] });
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, programs.length);
    // the few that need more room than the ready-made shader has get one of their own
    codes.forEach((c, i) => {
      if (!c) this.runOne(programs[i]!, first[i]!, area, reach, [(i % columns) * area.width, Math.floor(i / columns) * area.height]);
    });
  }

  private runOne(program: Program, first: number, area: Frame, reach?: number, corner: [number, number] = [0, 0]): void {
    const { gl } = this;
    const s = this.shader(S.VERTEX, S.ownShader(program));
    this.surroundings(s, area, reach);
    this.set(s, { pixels: [area.width, area.height], corner });
    const k = S.constants(program, first);
    if (k.length) gl.uniform4fv(s.at('k'), k);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(...corner, area.width, area.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.SCISSOR_TEST);
  }

  /** What every program can see: the photos, the pictures drawn before, and how large a pixel is. */
  private surroundings(s: Shader, area: Frame, reach?: number): void {
    const { gl } = this;
    const seen = extent(area, reach);
    gl.useProgram(s.id);
    const shape = this.photos[0]!.width / this.photos[0]!.height;
    ['photo', 'photo2'].forEach((name, i) => {
      const { texture, width, height } = this.photos[this.two ? i : 0]!;
      // a photo covers the image and is cut where the shapes differ; tissue is grown for the shape of the first
      const [px, py] = [width / height, 1];
      const [ex, ey] = reach ? [shape, 1] : seen;
      const cover = Math.max(ex / px, ey / py);
      const fit = [seen[0] / (px * cover), seen[1] / (py * cover)];
      this.set(s, { [`${name}_fit`]: fit, [`${name}_lod`]: Math.max(0, Math.log2((height * fit[1]!) / area.height)) });
      this.read2D(s, name, texture, i && 4);
    });
    this.set(s, { unit: (2 * seen[1]) / area.height, extent: seen });
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.pictures.texture);
    gl.uniform1i(s.at('pictures'), 1);
  }

  // ---- WebGL housekeeping

  protected set(s: Shader, values: Values): void {
    const { gl } = this;
    gl.useProgram(s.id);
    for (const [name, v] of Object.entries(values)) {
      const at = s.at(name);
      if (!at) continue;
      if (name === 'grid') gl.uniform2iv(at, v as number[]);
      else if (name === 'second') gl.uniform1i(at, v as number);
      else if (typeof v === 'number') gl.uniform1f(at, v);
      else gl.uniform2fv(at, v);
    }
  }

  protected read2D(s: Shader, name: string, texture: WebGLTexture, unit: number): void {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform1i(s.at(name), unit);
  }

  protected target(texture: WebGLTexture | null, { width, height }: Frame): void {
    const { gl } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, texture && this.frame);
    if (texture) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    else if (this.canvas.width !== width || this.canvas.height !== height) Object.assign(this.canvas, { width, height });
    gl.viewport(0, 0, width, height);
  }

  private texture(kind: number, filter: number, wrap: number = WebGL2RenderingContext.CLAMP_TO_EDGE): WebGLTexture {
    const { gl } = this;
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(kind, t);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]] as const) gl.texParameteri(kind, k, v);
    return t;
  }

  private room(width: number, height: number, layers: number): Engine['pictures'] {
    const { gl } = this;
    const format = this.fine ? gl.RGBA16F : gl.RGBA8;
    if (this.pictures) [this.pictures.texture, ...this.pictures.scratch].forEach((t) => gl.deleteTexture(t));
    const scratch = (): WebGLTexture => {
      const t = this.texture(gl.TEXTURE_2D, gl.LINEAR, gl.MIRRORED_REPEAT);
      gl.texStorage2D(gl.TEXTURE_2D, 1, format, width, height);
      return t;
    };
    const texture = this.texture(gl.TEXTURE_2D_ARRAY, gl.LINEAR, gl.MIRRORED_REPEAT);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, format, width, height, layers);
    return { texture, scratch: [scratch(), scratch()], layers, width, height };
  }

  private start(vertex: string, fragment: string): WebGLProgram {
    const { gl } = this;
    const id = gl.createProgram();
    for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(kind)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(id, shader);
    }
    gl.linkProgram(id);
    return id;
  }

  private finish(key: string, id: WebGLProgram): Shader {
    const { gl } = this;
    if (!gl.getProgramParameter(id, gl.LINK_STATUS)) {
      const logs = gl.getAttachedShaders(id)!.map((s) => gl.getShaderInfoLog(s));
      throw new Error(`A shader could not be prepared: ${logs.join('\n')}${gl.getProgramInfoLog(id)}`);
    }
    gl.getAttachedShaders(id)!.forEach((s) => gl.deleteShader(s));
    const places = new Map<string, WebGLUniformLocation | null>();
    const shader: Shader = {
      id,
      at: (name) => {
        if (!places.has(name)) places.set(name, gl.getUniformLocation(id, name));
        return places.get(name)!;
      },
    };
    this.shaders.set(key, shader);
    if (this.shaders.size > SHADERS_KEPT) {
      const oldest = [...this.shaders.keys()].find((k) => !READY_MADE.has(k))!;
      gl.deleteProgram(this.shaders.get(oldest)!.id);
      this.shaders.delete(oldest);
    }
    return shader;
  }

  protected shader(vertex: string, fragment: string): Shader {
    return this.shaders.get(fragment) ?? this.finish(fragment, this.start(vertex, fragment));
  }

  /** The first problem the graphics card has reported, for tests. */
  problem(): number {
    return this.gl.getError();
  }
}

const READY_MADE = new Set([S.ANY_PROGRAM, ...Object.values(S.FROM_PICTURE), S.GROWTH_SHOW, ...Object.values(S.LAWS).flatMap((l) => [l.start, l.step])]);

const extent = ({ width, height }: Frame, reach?: number): [number, number] => (reach ? [reach, reach] : [width / height, 1]);
