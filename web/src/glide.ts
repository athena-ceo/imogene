// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The close-up's movement: gliding from one image to its relatives, by click, key, wheel or finger.
// The view is always a blend of two arrangements: where it is, `at`, and where it goes, `to`.
import { type Individual, api } from './api';
import { type Kin, type Spot, type View, ancestry, arrange, between } from './arrange';
import { membrane, outline } from './membrane';
import { paint, ratio } from './studio';

const SVG = 'http://www.w3.org/2000/svg';
const same = (a: View | null, b: View | null): boolean => a?.image === b?.image && a?.tree === b?.tree;

export type Arrival = { image: Individual; tree: boolean; ancestors: number; generations: number };
type Options = {
  field: HTMLElement;
  photo: (photo: string | null, images: Individual[]) => string | null;
  label: (i: Individual) => string;
  arrived: (a: Arrival) => void;
  failed: (e: unknown) => void;
};

export class Glide {
  private images = new Map<string, Individual>();
  private broods = new Map<string, string[]>();
  private young = new Map<string, string[]>();
  private asked = new Map<string, Promise<void>>();
  private tiles = new Map<string, HTMLButtonElement>();
  private came = new Map<string, string>(); // which relative one arrived from, to go back the same way
  private links: SVGSVGElement;
  private at: View | null = null;
  private to: View | null = null;
  private t = 0;
  private frameId = 0;
  private photo: string | null = null;
  private shape = 1.6;
  private chosen: string[] = [];
  private axis: { along: 'x' | 'y'; sign: number } | null = null;
  private reach = 1;
  private hold: [number, number] | null = null;
  private dragged = false;
  private idle = 0;
  private stop = new AbortController();

  private kin: Kin = {
    parents: (id) => (this.images.get(id)?.parents ?? []).filter((p) => this.images.has(p)),
    children: (id) => this.young.get(id) ?? [],
    brood: (id) => this.broods.get(this.images.get(id)!.generation) ?? [id],
  };

  constructor(private o: Options) {
    this.links = document.createElementNS(SVG, 'svg');
    this.links.setAttribute('aria-hidden', 'true');
    o.field.replaceChildren(this.links);
    this.listen();
  }

  end(): void {
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.idle);
    this.stop.abort();
  }

  private know(id: string): Promise<void> {
    let found = this.asked.get(id);
    if (!found) {
      found = api.family(id).then((f) => {
        for (const i of [...f.images, ...f.children, ...f.siblings]) this.images.set(i.id, i);
        const itself = f.images[0]!;
        const brood = [...f.siblings, itself].filter((i) => i.shown !== null || i === itself);
        this.broods.set(itself.generation, brood.sort((a, b) => (a.shown ?? 99) - (b.shown ?? 99)).map((i) => i.id));
        this.young.set(id, f.children.map((i) => i.id));
        this.photo ??= this.o.photo(f.photo, f.images);
      });
      found.catch(() => this.asked.delete(id));
      this.asked.set(id, found);
    }
    return found;
  }

  async open(id: string): Promise<void> {
    try {
      await this.know(id);
      if (this.photo) this.shape = await ratio(this.photo);
    } catch (e) {
      return this.o.failed(e);
    }
    if (this.stop.signal.aborted) return;
    this.at = { image: id, tree: false };
    this.settle();
    this.tile(id).focus({ preventScroll: true });
  }

  mark(chosen: string[]): void {
    this.chosen = chosen;
    for (const [id, tile] of this.tiles) tile.classList.toggle('chosen', chosen.includes(id));
  }

  tree(on: boolean): void {
    if (this.at) void this.go({ image: this.at.image, tree: on });
  }

  resize(): void {
    if (this.at && !this.to) this.redraw();
  }

  // ---- drawing one moment

  private field = () => {
    const { clientWidth: width, clientHeight: height } = this.o.field;
    return { width, height, shape: this.photo ? this.shape : width < 620 ? 1 : 1.6 };
  };

  private tile(id: string): HTMLButtonElement {
    let tile = this.tiles.get(id);
    if (!tile) {
      const image = this.images.get(id)!;
      tile = document.createElement('button');
      tile.className = 'tile';
      tile.classList.toggle('chosen', this.chosen.includes(id));
      tile.setAttribute('aria-label', this.o.label(image));
      tile.append(document.createElement('canvas'));
      tile.onclick = () => {
        if (!this.dragged) void this.go({ image: id, tree: false });
      };
      this.draw(tile, id, 256);
      this.tiles.set(id, tile);
      this.o.field.append(tile);
    }
    return tile;
  }

  private draw(tile: HTMLButtonElement, id: string, height: number): void {
    const canvas = tile.firstChild as HTMLCanvasElement;
    const uses = /\bphoto\b/.test(this.images.get(id)!.formula) ? this.photo : null;
    void paint(canvas, this.images.get(id)!.tree, height * this.field().shape, height, uses).catch(this.o.failed);
  }

  private frame(): void {
    const f = this.field();
    const [a, b] = [arrange(this.at!, this.kin, f), this.to ? arrange(this.to, this.kin, f) : null];
    const spots = between(a, b ?? a, this.t);
    this.o.field.classList.toggle('descent', (this.to ?? this.at!).tree);
    for (const [id, s] of spots) {
      Object.assign(this.tile(id).style, {
        display: '',
        width: `${s.w}px`,
        height: `${s.h}px`,
        transform: `translate(${s.x - s.w / 2}px,${s.y - s.h / 2}px)`,
        opacity: `${s.seen}`,
        zIndex: `${s.z}`,
        borderRadius: outline(membrane(id), s.k),
      });
    }
    for (const [id, tile] of this.tiles) if (!spots.has(id)) tile.style.display = 'none';
    this.links.replaceChildren(...this.lines(this.at!, a, spots, 1 - this.t), ...(b ? this.lines(this.to!, b, spots, this.t) : []));
  }

  /** Stems join the image to its parents and children, and in the family tree every ancestor to its own parents. */
  private lines(v: View, own: Map<string, Spot>, spots: ReturnType<typeof between>, seen: number): SVGPathElement[] {
    if (seen < 0.02) return [];
    const pairs = v.tree
      ? [...own.keys()].flatMap((c) => this.kin.parents(c).map((p) => [c, p] as const))
      : [...this.kin.parents(v.image), ...this.kin.children(v.image)].map((r) => [v.image, r] as const);
    return pairs.map(([from, to]) => {
      const [c, e] = [spots.get(from)!, spots.get(to)!];
      const y = (c.y + e.y) / 2;
      const path = document.createElementNS(SVG, 'path');
      path.setAttribute('d', `M${c.x} ${c.y}C${c.x} ${y} ${e.x} ${y} ${e.x} ${e.y}`);
      path.setAttribute('stroke-width', String(v.tree ? Math.max(2, Math.min(4, e.w / 26)) : 4));
      path.setAttribute('opacity', String(seen * e.seen));
      return path;
    });
  }

  // ---- arriving

  private redraw(): void {
    const { image } = this.at!;
    this.frame();
    this.draw(this.tile(image), image, this.field().height * 0.54);
  }

  private settle(): void {
    // once ended, nothing arrives any more: it would open again what the person has just closed
    if (this.stop.signal.aborted) return;
    const { image, tree } = this.at!;
    this.redraw();
    const rows = ancestry(image, this.kin);
    this.o.arrived({ image: this.images.get(image)!, tree, ancestors: rows.flat().length - 1, generations: rows.length - 1 });
    // the next step is probably to a neighbour: know it already
    if (!tree) for (const n of [this.next(-1, 0), this.next(1, 0), this.next(0, -1), this.next(0, 1)]) if (n) void this.know(n).catch(() => undefined);
  }

  private arrive(): void {
    const [from, here] = [this.at!.image, this.to!.image];
    if (this.kin.parents(here).includes(from)) this.came.set(`${here} down`, from);
    if (this.kin.children(here).includes(from)) this.came.set(`${here} up`, from);
    this.at = this.to;
    this.to = null;
    this.t = 0;
    this.settle();
    // the tile that had the keyboard may have left the view
    const held = document.activeElement;
    if (!held || held === document.body || this.o.field.contains(held)) this.tile(here).focus({ preventScroll: true });
  }

  private run(end: 0 | 1): void {
    cancelAnimationFrame(this.frameId);
    if (!this.to) return;
    const [from, start] = [this.t, performance.now()];
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const lasts = calm ? 1 : 420 * Math.max(0.35, Math.abs(end - from));
    const step = (now: number): void => {
      const q = Math.min(1, Math.max(0, (now - start) / lasts));
      this.t = from + (end - from) * (1 - (1 - q) ** 3);
      if (q < 1) {
        this.frame();
        this.frameId = requestAnimationFrame(step);
      } else if (end) this.arrive();
      else {
        this.to = null;
        this.t = 0;
        this.frame();
      }
    };
    this.frameId = requestAnimationFrame(step);
  }

  private async go(v: View): Promise<void> {
    if (!this.at || same(v, this.at)) return;
    try {
      await this.know(v.image);
    } catch (e) {
      return this.o.failed(e);
    }
    if (this.stop.signal.aborted || same(v, this.at)) return;
    cancelAnimationFrame(this.frameId);
    if (this.to && !same(v, this.to) && this.t > 0.5) {
      this.at = this.to;
      this.t = 0;
    }
    if (!same(v, this.to)) {
      this.to = v;
      this.t = 0;
    }
    this.run(1);
  }

  /** The neighbour in a direction. Going back up or down returns to where one came from. */
  private next(x: number, y: number): string | undefined {
    const here = this.at!.image;
    if (x) {
      const brood = this.kin.brood(here);
      return brood[brood.indexOf(here) + x];
    }
    const kin = y > 0 ? this.kin.parents(here) : this.kin.children(here);
    const back = this.came.get(`${here} ${y > 0 ? 'down' : 'up'}`);
    return kin.find((n) => n === back) ?? kin[(kin.length - 1) >> 1];
  }

  // ---- by key, finger and wheel

  key(key: string): boolean {
    const d = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[key];
    if (!d || !this.at) return false;
    if (this.to) this.arrive();
    const n = this.next(...d);
    if (n) void this.go({ image: n, tree: false });
    return true;
  }

  private nudge(dx: number, dy: number): void {
    if (!this.at || (this.at.tree && !this.to)) return;
    cancelAnimationFrame(this.frameId);
    if (!this.to) {
      const along = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
      const sign = Math.sign(along === 'x' ? dx : dy);
      const n = sign && this.next(along === 'x' ? -sign : 0, along === 'y' ? -sign : 0);
      // one that is not known yet cannot be pulled in; it is being asked for
      if (!n || !this.broods.has(this.images.get(n)!.generation) || !this.young.has(n)) return;
      this.to = { image: n, tree: false };
      this.t = 0;
      this.axis = { along, sign };
      const f = this.field();
      const s = arrange(this.at, this.kin, f).get(n)!;
      this.reach = Math.max(120, Math.hypot(s.x - f.width / 2, s.y - f.height / 2));
    }
    if (!this.axis) return;
    this.t += ((this.axis.along === 'x' ? dx : dy) * this.axis.sign) / this.reach;
    if (this.t >= 1) {
      this.axis = null;
      this.arrive();
    } else if (this.t <= 0) {
      this.axis = null;
      this.to = null;
      this.t = 0;
      this.frame();
    } else this.frame();
  }

  private release(): void {
    this.axis = null;
    this.run(this.t > 0.3 ? 1 : 0);
  }

  private listen(): void {
    const { signal } = this.stop;
    const { field } = this.o;
    field.addEventListener('pointerdown', (e) => ((this.hold = [e.clientX, e.clientY]), (this.dragged = false)), { signal });
    addEventListener(
      'pointermove',
      (e) => {
        if (!this.hold) return;
        const [dx, dy] = [e.clientX - this.hold[0], e.clientY - this.hold[1]];
        if (!this.dragged && Math.hypot(dx, dy) < 6) return;
        this.dragged = true;
        this.hold = [e.clientX, e.clientY];
        this.nudge(dx, dy);
      },
      { signal },
    );
    for (const end of ['pointerup', 'pointercancel']) {
      addEventListener(
        end,
        () => {
          if (this.hold && this.dragged) this.release();
          this.hold = null;
        },
        { signal },
      );
    }
    field.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const k = e.deltaMode ? 30 : 1;
        this.nudge(-(e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX) * k, -(e.shiftKey ? 0 : e.deltaY) * k);
        clearTimeout(this.idle);
        this.idle = window.setTimeout(() => this.release(), 130);
      },
      { signal, passive: false },
    );
  }
}
