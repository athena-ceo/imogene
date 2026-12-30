// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The history of an island as it is remembered: how many there were, where everyone was now and then, what is worth
// seeing, and whole moments from which any other can be lived again exactly. Nothing here draws.
import { type Census, census, living } from './census';
import { Ecosystem, type Kind, type Moment } from './ecosystem';
import { G, sq } from './genes';
import type { Reef } from './reefs';

export const EACH = 50; // steps between two sights of the whole island
export const CHAPTER = 1000; // steps that are saved together, with the moment at their end
const MOST = 30; // moments kept, here and on the server: when there are more, every other one is let go
const RECENT = 12;
const SEEN = 600; // sights kept, the latest: the others can be seen again

/** Everyone seen from very high: `NUMBERS` for each, who it is, x, y, what it lives on, and its line. */
export const NUMBERS = 5;
export type Sight = { tick: number; all: Float32Array; plant: Uint8Array; reefs: Reef[] };
/** Something worth coming down for, and how many steps before it begins. */
export type Scene = { what: 'hunt' | 'birth'; tick: number; who: number; x: number; y: number; lead: number };
/** What changed the island for good. A line is all that descends from one creature that came ashore. */
export type Mark = { what: 'ashore' | 'gone' | 'turned'; tick: number; line: number } | { what: 'hunters'; tick: number };
export type Page = { tick: number; census: Census; scenes: Scene[]; marks: Mark[] };
/** `kinds` are those that most of a line has become, each with all it descends from, the first time that it is so. */
export type Lived = { page: Page; sight: Sight; kinds: Kind[]; moment?: Moment };

const APART = 4; // metres around a scene in which few others are in the way
const [CHASE, LONGEST] = [3, 45]; // metres run after a prey, and steps, for a hunt worth seeing
const ROCK = 0.65; // the colour of the ground from which it is steep
const BIRTH = 5;
const SETTLED = 10; // hunters, before one says that there are some, or that a family of grazers has turned to hunting
type Chase = { from: number; x: number; y: number };

/** Lives an island on, a page at a time. */
export function* live(e: Ecosystem): Generator<Lived, never> {
  const chases = new Map<number, Chase>();
  let [before, hunted] = [census(e), hunting(e)];
  const told = new Set<number>();
  for (;;) {
    const best: Partial<Record<Scene['what'], Scene & { open: number }>> = {};
    for (let k = 0; k < EACH; k++) {
      e.step();
      for (const v of e.events) {
        const what = v.what === 'strike' && v.hit ? 'hunt' : v.what === 'birth' ? 'birth' : null;
        if (!what) continue;
        const who = v.what === 'strike' ? v.by : v.what === 'birth' ? v.of : 0;
        const at = e.animals.find((a) => a.id === who);
        if (!at) continue;
        const k = e.ground.at(at.x, at.y);
        if (e.ground.thicket[k] || e.ground.hue[k]! > ROCK) continue; // it could not be seen well there
        const chase = chases.get(who);
        const ran = chase ? Math.sqrt(sq(at.x - chase.x) + sq(at.y - chase.y)) : 0;
        if (what === 'hunt' && (living(at) !== 'hunters' || ran < CHASE || e.tick - at.born < 70)) continue;
        const open = Math.min(ran, 8) - e.animals.filter((a) => Math.abs(a.x - at.x) < APART && Math.abs(a.y - at.y) < APART).length / 2;
        if (open > (best[what]?.open ?? -Infinity)) best[what] = { what, who, tick: e.tick, x: at.x, y: at.y, open, lead: what === 'hunt' ? Math.min(LONGEST, e.tick - chase!.from + 4) : BIRTH };
      }
      for (const a of e.animals) {
        if (a.mood !== 'hunt') chases.delete(a.id);
        else if (!chases.has(a.id)) chases.set(a.id, { from: e.tick, x: a.x, y: a.y });
      }
      for (const v of e.events) if (v.what === 'death') chases.delete(v.id);
    }
    const [now, hunt] = [census(e), hunting(e)];
    const page = { tick: e.tick, census: now, scenes: Object.values(best).map(({ open: _, ...s }) => s), marks: [...marks(e, before, now), ...turned(e, hunted, hunt)] };
    [before, hunted] = [now, hunt];
    yield { page, sight: sight(e), kinds: leading(e, now, told), ...(e.tick % CHAPTER === 0 && { moment: e.save() }) };
  }
}

function leading({ kinds }: Ecosystem, { skins }: Census, told: Set<number>): Kind[] {
  const all: Kind[] = [];
  for (const { kind } of Object.values(skins)) {
    if (told.has(kind)) continue;
    told.add(kind);
    for (let k = kinds.get(kind); k; k = kinds.get(k.of)) all.push(k);
  }
  return all;
}

function marks(e: Ecosystem, was: Census, now: Census): Mark[] {
  const came = e.landings.filter((l) => l.at > e.tick - EACH && l.at <= e.tick);
  const lines = new Set([...Object.keys(was.lines).map(Number), ...came.map((l) => l.line)]);
  return [
    ...came.map((l): Mark => ({ what: 'ashore', tick: l.at, line: l.line })),
    ...[...lines].filter((l) => !now.lines[l]).map((line): Mark => ({ what: 'gone', tick: e.tick, line })),
    ...(was.count.hunters < SETTLED && now.count.hunters >= SETTLED ? [{ what: 'hunters', tick: e.tick } as const] : []),
  ];
}

/** How many of each line hunt. */
function hunting({ animals }: Ecosystem): Map<number, number> {
  const all = new Map<number, number>();
  for (const a of animals) if (living(a) === 'hunters') all.set(a.line, (all.get(a.line) ?? 0) + 1);
  return all;
}
/** The lines that came ashore to graze, and of which enough now hunt. */
function turned(e: Ecosystem, was: Map<number, number>, now: Map<number, number>): Mark[] {
  const came = new Set(e.landings.filter((l) => l.at <= e.tick && living(l) === 'hunters').map((l) => l.line));
  return [...now].filter(([line, n]) => n >= SETTLED && (was.get(line) ?? 0) < SETTLED && !came.has(line)).map(([line]) => ({ what: 'turned', tick: e.tick, line }));
}

export function sight(e: Ecosystem): Sight {
  const all = new Float32Array(e.animals.length * NUMBERS);
  e.animals.forEach((a, k) => all.set([a.id, a.x, a.y, a.genes[G.diet]!, a.line], k * NUMBERS));
  return { tick: e.tick, all, reefs: e.reefs.save().all, plant: Uint8Array.from(e.ground.cells, (k) => Math.round(e.ground.plant[k]! * 255)) };
}

/** Which moments are worth keeping, from all those there are: fewer the longer the history, and always the last. */
export function worth(ticks: readonly number[]): number[] {
  const last = Math.max(0, ...ticks);
  let spacing = CHAPTER;
  while (last / spacing > MOST) spacing *= 2;
  let stretch = -1;
  return [...ticks].sort((a, b) => a - b).filter((t) => {
    const first = Math.floor(t / spacing) > stretch;
    stretch = Math.floor(t / spacing);
    return first || t === last;
  });
}

/** Many pages as the one that is saved: how things stood at the end, and all that is worth seeing. */
export const chapter = (pages: readonly Page[]): Page => ({ ...pages.at(-1)!, scenes: (['hunt', 'birth'] as const).flatMap((w) => pages.flatMap((p) => p.scenes).filter((s) => s.what === w).slice(-1)), marks: pages.flatMap((p) => p.marks) });

export class Chronicle {
  readonly pages: Page[] = [];
  readonly scenes: Scene[] = [];
  readonly marks: Mark[] = [];
  private sights = new Map<number, Sight>();
  private moments = new Map<number, Moment | null>(); // null for one that is only on the server
  private recent: Moment[] = [];

  /** `fetch` brings a moment that is not here. */
  constructor(private readonly fetch: (tick: number) => Promise<Moment> = () => Promise.reject(new Error('no such moment'))) {}

  add({ page, sight, moment }: { page: Page; sight?: Sight; moment?: Moment }): void {
    this.pages.push(page);
    this.scenes.push(...page.scenes);
    // hunters are few again now and then: only the first time is worth saying, and once for each family that turns to it
    const said = (m: Mark): boolean => this.marks.some((x) => x.what === m.what && (m.what !== 'turned' || (x.what === 'turned' && x.line === m.line)));
    for (const m of page.marks) if ((m.what !== 'hunters' && m.what !== 'turned') || !said(m)) this.marks.push(m);
    if (sight) this.see(sight);
    if (moment) this.has(moment.tick, moment);
  }
  see(sight: Sight): void {
    this.sights.delete(sight.tick);
    this.sights.set(sight.tick, sight);
    for (const tick of this.sights.keys()) if (this.sights.size > SEEN) this.sights.delete(tick);
      else break;
  }
  /** There is a moment to live again from, here or elsewhere. */
  has(tick: number, moment: Moment | null = null): void {
    this.moments.set(tick, moment);
    const kept = new Set(worth([...this.moments.keys()]));
    for (const t of this.moments.keys()) if (!kept.has(t)) this.moments.delete(t);
  }

  /** A moment someone has just been near, and may go back to. */
  keep = (moment: Moment): void => {
    this.recent = [...this.recent.filter((m) => m.tick !== moment.tick), moment].slice(-RECENT);
  };

  /** The last step that has been lived. */
  get now(): number {
    return this.pages.at(-1)?.tick ?? 0;
  }

  /** The last page before a step, or the first of all. */
  page(tick: number): Page | undefined {
    let [low, high] = [0, this.pages.length];
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if (this.pages[middle]!.tick <= tick) low = middle;
      else high = middle;
    }
    return this.pages[low];
  }
  sight = (tick: number): Sight | undefined => this.sights.get(tick);

  /** The next scene of a kind after a step, or the first of them all when there is none. */
  scene(what: Scene['what'], after: number): Scene | undefined {
    const all = this.scenes.filter((s) => s.what === what);
    return all.find((s) => s.tick > after) ?? all[0];
  }

  /** The nearest moment at a step or before it, from which it can be lived again; none if that is the very beginning. */
  async before(tick: number): Promise<Moment | null> {
    const last = (all: number[]): number => Math.max(0, ...all.filter((t) => t <= tick));
    const [kept, recent] = [last([...this.moments.keys()]), last(this.recent.map((m) => m.tick))];
    if (recent && recent >= kept) return this.recent.find((m) => m.tick === recent)!;
    if (!kept) return null;
    const here = this.moments.get(kept);
    if (here) return here;
    try {
      const found = await this.fetch(kept);
      if (this.moments.has(kept)) this.moments.set(kept, found);
      return found;
    } catch {
      this.moments.delete(kept); // from the one before, the same is lived again, only longer
      return this.before(tick);
    }
  }
}
