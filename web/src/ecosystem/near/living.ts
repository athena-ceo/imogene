// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The living island as a screen shows it: where and when one is, who lives there, and what is worth seeing. It goes on by
// itself only while someone watches. view.ts draws it, visit.ts lives a moment of it again.
import type { Creature } from '../../creatures/genes';
import { grow } from '../../creatures/growth';
import type { Sitter } from '../../creatures/portraits';
import type { Cloth } from '../../creatures/garden';
import { type Lead, type Living as Diet, living } from '../census';
import { Chronicle, EACH, type Lived, type Page, type Scene } from '../chronicle';
import { ashore, type Country } from '../country';
import { Ecosystem, type Landing, type Moment, type Mood } from '../ecosystem';
import type { Asked, Told } from '../life.worker';
import LifeWorker from '../life.worker?worker';
import type { Mind, Thinking } from '../mind';
import { type Spread, spreading } from '../spreading';
import { Bodies, traits } from './bodies';
import { breadth, drifted, opening, type Reef } from '../reefs';
import type { Weaver } from './coats';
import { type Covered, View, type Where } from './view';
import { type Seen, Visit } from './visit';

const AHEAD = 600; // steps lived before they are shown
const BACK = 25; // steps
const BIRTH = 5; // steps before a birth
const AFTER = 60; // steps after a scene, to look for the next
const TENSE = 0.4; // time slows by itself around a strike
const MANY = 16; // of each creature that comes ashore
const LATER = 2500; // steps that hunters come after the others, when there are no animals yet: they need prey
const SHOWS = 150; // milliseconds between two times that what is written changes
const RECALLS = 3000; // steps whose sights are found again at once

/** A creature whose descendants live here. */
export type Settler = { line: number; key: string; name: string; creature: Creature; skin: Cloth };
/** What most of a family wore at a step, and how many they were. Nothing more is known of what was lived before it was told. */
export type Fashion = { tick: number; many: number; skin: Cloth; lead?: Lead };
/** A kind between a creature that came ashore and one of its descendants. */
export type Descendant = { kind: number; creature: Creature; skin: Cloth };
export type Coming = Settler & { hunts: boolean };
/** What an animal is doing, for whoever watches. */
export type Doing = Mood | 'strike' | 'caught' | 'died';
/** The animal that is followed. */
export type One = { id: number; diet: Diet; doing: Doing; lived: number; hurt: number; line: number; generation: number; other: 'prey' | 'hunter' | null; young: boolean; parent: boolean; kind: number; branched: boolean; mind: Mind; now?: Thinking };
/** The reef that is looked at. `lets` is how many of the grazers and of the hunters there are now could go inside; `age` in
 * generations of animals; `others`: whether there is another one to go to. */
export type Lattice = { id: number; ruin: boolean; left: number; generation: number; age: number; guests: number; dead: number; young: number; parent: number; others: { reefs: boolean; ruins: boolean }; lets: { grazers: [number, number]; hunters: [number, number] } };
/** What the screen says, a few times a second. */
export type Look = { tick: number; now: number; page?: Page; there: 'above' | 'coming' | 'below'; playing: boolean; hunt: boolean; birth: boolean; one: One | null; reef: Lattice | null; reefs: boolean; ruins: boolean; ashore: number[]; hunters: boolean };
/** All that is kept of a life. `pages` and `moments` only go as far as `last`, from which it goes on. */
export type Past = { landings: Landing[]; pages: Page[]; moments: number[]; last: Moment | null };
export type Heard = { onLook: (l: Look) => void; onLost: () => void; onLived?: (l: Lived) => void; /** What many of them carry now. */ onSpread?: (s: Spread[]) => void; fetch?: (tick: number) => Promise<Moment>; weaver?: Weaver };
/** Where no image can be bred, a family keeps the one it came ashore with. */
const NONE: Weaver = { worn: () => undefined, young: async () => [], chosen: () => undefined };

export class Living {
  readonly chronicle: Chronicle;
  private settlers = new Map<number, Settler>();
  private visit: Visit | null = null;
  private coming: { visit: Visit | null; who: number | null; spot: { x: number; y: number } | null; line: number | null } | null = null;
  private asked = 0; // times one has asked to be somewhere: only the last counts
  private at: number;
  private worker = new LifeWorker();
  private recalled: ((m: Moment) => void) | null = null;
  private recalling = 0;
  private until = 0;
  private landed: ((l: Landing[]) => void) | null = null;
  private frame = 0;
  private last = 0;
  private shown = 0;
  private bodies: Bodies;
  private view!: View;
  playing = true;
  /** The timeline is being moved. */
  holding = false;
  /** Steps in a second: from the air, and among them. */
  pace = { above: 200, below: 2 };

  static async open(stage: HTMLElement, seed: number, where: Where, settlers: readonly Settler[], past: Past, heard: Heard): Promise<Living> {
    const l = new Living(seed, settlers, past, heard);
    l.view = await View.open(stage, where, l.bodies, {
      onPick: (id, spot) => {
        const reef = spot && l.view.reefAt(spot.x, spot.y);
        if (l.visit && id !== null) l.follow(id);
        else if (reef) l.stand(reef);
        else if (!l.visit && spot && l.landings.length) void l.come(l.at, null, spot);
      },
      onRise: l.rise,
      onFall: (spot) => void (!l.coming && l.landings.length && l.come(l.at, null, spot)),
      onLost: heard.onLost,
    });
    l.begin(past.last);
    return l;
  }

  private constructor(private seed: number, settlers: readonly Settler[], past: Past, private heard: Heard) {
    this.landings = [...past.landings];
    for (const s of settlers) this.settlers.set(s.line, s);
    this.bodies = new Bodies(seed, (line) => this.settlers.get(line)!, { looks: (skins, grain) => this.view.looks(skins, grain), ready: (skin) => this.view.ready(skin) }, heard.weaver ?? NONE);
    this.chronicle = new Chronicle(heard.fetch);
    for (const page of past.pages) this.chronicle.add({ page });
    for (const m of past.moments) this.chronicle.has(m);
    if (past.last) this.chronicle.has(past.last.tick, past.last);
    this.at = this.chronicle.now;
  }
  private landings: Landing[];

  get country(): Country {
    return this.view.country;
  }

  private begin(from: Moment | null): void {
    this.worker.onmessage = ({ data }: MessageEvent<Told>) => {
      if ('lived' in data) {
        this.chronicle.add(data.lived);
        const kinds = new Map(data.lived.kinds.map((k) => [k.id, k]));
        for (const kind of kinds.keys()) void this.bodies.skin(kind, kinds);
        this.heard.onLived?.(data.lived);
        if (this.heard.onSpread && data.lived.moment) this.heard.onSpread(spreading(data.lived.moment.animals, (kind) => this.bodies.made(kind)?.creature));
      } else if ('landed' in data) {
        this.landings.push(...data.landed);
        this.landed?.(data.landed);
      } else if ('seen' in data) this.chronicle.see(data.seen);
      else this.recalled?.(data.recalled);
    };
    this.tell({ do: 'begin', seed: this.seed, country: this.country, landings: this.landings, from });
    this.view.sow(this.empty().ground.thicket);
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.next);
  }
  private tell = (a: Asked): void => this.worker.postMessage(a);
  private empty = (): Ecosystem => new Ecosystem(this.seed, this.country, this.landings, {}, drifted(this.seed, this.country));

  // ---- who lives here

  portrait = (s: Sitter): Promise<string | null> => this.view.portrait(s);

  /** They come ashore now, each where the ground suits it. */
  async land(coming: readonly Coming[]): Promise<Landing[]> {
    const first = !this.landings.length;
    this.rise();
    this.at = this.chronicle.now;
    this.playing = true;
    const landings = coming.map(({ hunts, ...s }) => {
      this.settlers.set(s.line, s);
      const genes = traits(grow(s.creature), this.view.looks([s.skin], s.creature.grain)[0]!, hunts);
      return { line: s.line, genes, ...(s.creature.mind && { mind: s.creature.mind }), ...ashore(this.country, genes, this.view.landing), many: MANY };
    });
    const done = new Promise<Landing[]>((yes) => (this.landed = yes));
    this.tell({ do: 'land', landings, after: coming.map(({ hunts }) => (first && hunts ? LATER : 1)) });
    return done;
  }

  // ---- coming and going

  /** The nearest moment before a step is lived again up to it, away from the page. All that is seen on the way is seen again,
   * from a step `since` which one may ask for. */
  private async recall(until: number, since = until): Promise<Moment | null> {
    this.recalling = 0; // only the last to be asked for is lived again
    const from = await this.chronicle.before(since);
    if (until < 1 || from?.tick === until) return from;
    return new Promise((yes) => {
      this.recalled = yes;
      this.tell({ do: 'recall', from, until });
    });
  }

  /** Be there at a step: beside someone, at a place, or beside one of a family. */
  async come(tick: number, who: number | null, spot: { x: number; y: number } | null, far = 16, line: number | null = null): Promise<void> {
    const wanted = Math.max(1, Math.min(this.chronicle.now - 3, Math.floor(tick)));
    const asked = ++this.asked;
    const coming = (this.coming = { visit: null as Visit | null, who, spot, line });
    if (!this.visit) this.at = wanted;
    if (spot) {
      this.view.followed = this.view.reef = null;
      this.view.fly(spot, this.visit ? undefined : far);
    }
    this.look();
    const from = await this.recall(wanted - 2);
    if (asked !== this.asked) return;
    const island = this.empty();
    if (from) island.restore(from);
    // whoever is there needs a body
    await Promise.all([...new Set(island.animals.map((a) => a.line))].map((line) => this.bodies.body([...island.kinds.values()].find((k) => k.line === line && !k.of)!.id, island.kinds)));
    if (asked === this.asked) coming.visit = new Visit(island, wanted, this.view.stride, this.chronicle.keep);
  }

  private arrive(): void {
    if (!this.coming?.visit?.arrive(() => performance.now(), 9)) return;
    const { who, spot, line, visit } = this.coming;
    this.visit = visit;
    this.coming = null;
    const near = spot && [...visit.seen.values()].map((s) => ({ s, d: Math.hypot(s.x - spot.x, s.y - spot.y) })).filter(({ d }) => d < 7).sort((a, b) => a.d - b.d)[0]?.s;
    const found = (who !== null && visit.seen.get(who)) || (line !== null && [...visit.seen.values()].find((s) => s.animal.line === line && s.fallen < 0)) || near;
    this.playing = true;
    if (found && this.view.reef === null) this.follow(found.animal.id);
    this.look();
  }

  /** Go and stand before a reef. */
  stand = (r: Reef): void => {
    this.view.followed = null;
    const far = Math.max(8, breadth(r.most) * 4.2);
    if (!this.visit) void this.come(this.at, null, r, far);
    else this.view.fly(r, far);
    this.view.reef = r.id;
    this.look();
  };
  /** The reef with the most animals inside, then the next. */
  reef = (): void => {
    const inside = this.inside();
    const all = this.view.reefs.filter((r) => !r.died).sort((a, b) => (inside.get(b.id) ?? 0) - (inside.get(a.id) ?? 0) || b.guests - a.guests);
    if (all.length) this.stand(all[(all.findIndex((r) => r.id === this.view.reef) + 1) % all.length]!);
  };
  ruin = (): void => {
    const all = this.view.reefs.filter((r) => r.died).sort((a, b) => b.mass - a.mass);
    if (all.length) this.stand(all[(all.findIndex((r) => r.id === this.view.reef) + 1) % all.length]!);
  };
  origin = (): void => {
    const { reefs, reef } = this.view;
    const from = reefs.find((r) => r.id === reefs.find((o) => o.id === reef)?.parent);
    if (from) this.stand(from);
  };
  private inside(): Map<number, number> {
    const all = this.visit ? [...this.visit.seen.values()].filter((s) => s.fallen < 0) : [];
    return new Map(this.view.reefs.map((r) => [r.id, all.filter((s) => Math.hypot(s.x - r.x, s.y - r.y) < breadth(r.most) && opening(r.genes) > s.animal.mass).length]));
  }

  follow = (id: number): void => {
    const s = this.visit?.seen.get(id);
    if (!s) return;
    this.view.followed = id;
    this.view.reef = null;
    this.view.fly(s);
    this.look();
  };
  /** What covers the screen: what is looked at stands in the middle of the rest. */
  beside = (covered: Covered): void => void (this.view.covered = covered);
  whereabouts = (): { x: number; y: number } | null => this.view.whereabouts();
  leave = (): void => void ((this.view.followed = this.view.reef = null), this.look());

  rise = (): void => {
    if (!this.visit && !this.coming) return;
    this.at = Math.min(this.chronicle.now, this.tick);
    this.asked++;
    this.visit = this.coming = null;
    this.playing = false;
    this.view.reef = null;
    this.view.fly(null);
    this.look();
  };

  scene = (what: Scene['what']): void => {
    const next = this.chronicle.scene(what, this.tick + (this.visit ? AFTER : 1));
    if (next) void this.come(next.tick - next.lead, next.who, next);
  };
  earlier = (): void => void (this.visit && this.come(this.visit.tick - BACK, this.view.followed, null));
  /** Come down to one of a family, wherever one is, or go on to the next of them. */
  meet = (line: number): void => {
    const all = this.chronicle.sight(this.sighted());
    if (this.visit) {
      const ids = [...this.visit.seen.values()].filter((x) => x.animal.line === line && x.fallen < 0).map((x) => x.animal.id).sort((a, b) => a - b);
      const next = ids.find((id) => id > (this.view.followed ?? 0)) ?? ids[0];
      return void (next && this.follow(next));
    }
    for (let k = 0; all && k < all.all.length; k += 5) if (all.all[k + 4] === line) return void this.come(all.tick, all.all[k]!, { x: all.all[k + 1]!, y: all.all[k + 2]! }, undefined, line);
    void this.come(this.at, null, null, undefined, line); // where they are isn't known yet: it will be once one is there
  };
  play = (): void => {
    this.playing = !this.playing;
    this.look();
  };
  /** Go to another moment, in the same place. */
  move = (tick: number, settled: boolean): void => {
    this.holding = !settled;
    if (!this.visit) this.at = Math.min(this.chronicle.now, tick);
    else if (settled) void this.come(tick, null, this.view.middle());
    this.look();
  };

  about = (): void => void (this.visit && this.follow(this.visit.seen.get(this.view.followed!)!.about));
  young = (): void => void this.follow(this.youngest(this.view.followed!)!);
  parent = (): void => {
    const { born, parent } = this.visit!.seen.get(this.view.followed!)!.animal;
    void this.come(born - BIRTH, parent, null);
  };
  /** From the first kind that branched off the creature that came ashore to this one. */
  line = async (kind: number): Promise<Descendant[]> => {
    const { kinds } = this.visit!;
    const all: Descendant[] = [];
    for (let k = kinds.get(kind)!; k.of; k = kinds.get(k.of)!) {
      const { creature, skin } = await this.bodies.body(k.id, kinds);
      all.unshift({ kind: k.id, creature, skin });
    }
    return all;
  };
  /** The history of a family, as its skins tell it. */
  family = (line: number): Fashion[] => {
    let { skin } = this.settlers.get(line)!;
    const skins = new Map<number, Cloth | undefined>([[0, skin]]);
    return this.chronicle.pages.flatMap(({ tick, census: { lines, skins: leads } }) => {
      if (!lines[line]) return [];
      const lead = leads?.[line];
      const kind = lead?.of && lead.kind;
      if (kind && !skins.has(kind)) skins.set(kind, this.bodies.worn(kind, line));
      skin = skins.get(kind ?? 0) ?? skin; // of one that is not known yet, what the family wore until then
      return [{ tick, many: lines[line], skin, lead }];
    });
  };
  private youngest = (id: number): number | undefined => [...this.visit!.seen.values()].filter((s) => s.animal.parent === id && s.fallen < 0).sort((a, b) => b.animal.born - a.animal.born)[0]?.animal.id;

  // ---- time

  /** The moment shown, wherever one is. */
  get tick(): number {
    return this.visit?.tick ?? this.at;
  }

  private next = (time: number): void => {
    this.frame = requestAnimationFrame(this.next);
    if (document.visibilityState !== 'visible') return;
    const dt = Math.min(0.05, Math.max(0, time - this.last) / 1000);
    this.last = time;
    const until = this.landings.length ? Math.ceil((this.tick + AHEAD) / EACH) * EACH : 0;
    if (until > this.until) this.tell({ do: 'until', tick: (this.until = until) });
    if (this.coming) this.arrive();
    const { visit, view } = this;
    if (visit) {
      if (this.playing && !this.coming && visit.tick < this.chronicle.now - 4) {
        const tense = view.followed !== null && visit.tense(view.followed);
        visit.advance(Math.min(1, dt * this.pace.below * (tense ? TENSE : 1)));
      }
      visit.events.length = 0;
      view.below(visit);
    } else {
      if (this.playing && !this.holding && !this.coming) this.at = Math.min(this.chronicle.now, this.at + dt * this.pace.above);
      this.above();
    }
    view.moment(dt);
    if (time - this.shown > SHOWS) {
      this.shown = time;
      this.look();
    }
  };

  /** The step of the last sight of the whole island, or of the first one there is. */
  private sighted = (): number => Math.max(EACH, Math.floor(this.at / EACH) * EACH);
  private above(): void {
    const tick = this.sighted();
    const here = this.chronicle.sight(tick);
    if (here) return this.view.above(here, this.chronicle.sight(tick + EACH) ?? here, Math.min(1, Math.max(0, this.at - tick) / EACH));
    if (!this.landings.length || tick > this.chronicle.now || this.coming || this.holding || tick === this.recalling) return;
    // it was lived too long ago to be remembered, so it is lived again, from before it: a moment is not seen on the way from itself
    void this.recall(Math.min(this.chronicle.now, tick + RECALLS), tick - 1);
    this.recalling = tick;
  }

  private look(): void {
    const { chronicle, tick } = this;
    const s = this.view.followed === null ? undefined : this.visit?.seen.get(this.view.followed);
    const has = (what: Scene['what']): boolean => chronicle.scenes.some((x) => x.what === what);
    const page = chronicle.page(tick);
    // whoever is counted has come: what is said of them changes with the count
    const later = this.landings.filter((l) => l.at > (page?.tick ?? 0));
    const ashore = this.landings.filter((l) => !later.includes(l)).map((l) => l.line);
    this.heard.onLook({ tick, now: chronicle.now, page, ashore, hunters: later.some((l) => living(l) === 'hunters'), there: this.coming ? 'coming' : this.visit ? 'below' : 'above', playing: this.playing, hunt: has('hunt'), birth: has('birth'), one: s ? this.one(s) : null, reef: this.lattice(), reefs: this.view.reefs.some((r) => !r.died), ruins: this.view.reefs.some((r) => r.died) });
  }

  private lattice(): Lattice | null {
    const { reefs, reef } = this.view;
    const r = reefs.find((o) => o.id === reef);
    if (!r || !this.visit) return null;
    const all = [...this.visit.seen.values()].filter((x) => x.fallen < 0);
    const lets = (hunts: boolean): [number, number] => {
      const some = all.filter((x) => (living(x.animal) === 'hunters') === hunts);
      return [some.filter((x) => opening(r.genes) > x.animal.mass).length, some.length];
    };
    const at = (tick: number): number => this.chronicle.page(tick)?.census.generation ?? 0;
    const fed = r.dead + r.guests;
    return {
      id: r.id, ruin: r.died > 0, left: r.mass / r.most, generation: r.generation, age: Math.max(0, Math.round(at(this.tick) - at(r.born))), guests: this.inside().get(r.id) ?? 0, dead: fed ? r.dead / fed : 1,
      young: reefs.filter((o) => o.parent === r.id).length, parent: reefs.some((o) => o.id === r.parent) ? r.parent : 0,
      others: { reefs: reefs.some((o) => o !== r && !o.died), ruins: reefs.some((o) => o !== r && o.died) }, lets: { grazers: lets(false), hunters: lets(true) },
    };
  }

  private one(s: Seen): One {
    const { id, age, span, store, line, kind, generation, parent, mind, hurt } = s.animal;
    const doing: Doing = s.fallen >= 0 ? (age < span && store > 0 ? 'caught' : 'died') : s.up > 0 ? 'strike' : s.mood;
    const other = (s.mood === 'hunt' || s.mood === 'flee') && this.visit!.seen.has(s.about) ? (s.mood === 'flee' ? 'hunter' : 'prey') : null;
    return { id, diet: living(s.animal), doing, lived: Math.min(100, Math.round((age / span) * 100)), hurt, line, generation, other, young: this.youngest(id) !== undefined, parent: parent > 0, kind, branched: !!this.visit!.kinds.get(kind)!.of, mind, now: this.visit!.thinking(id) };
  }

  close(): void {
    cancelAnimationFrame(this.frame);
    this.worker.terminate();
    this.view.close();
  }
}
