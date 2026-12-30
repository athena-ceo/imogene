// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Lives an island on, away from the page, which goes on moving meanwhile. It goes no further than it is asked to.
import { EACH, live, sight, type Lived } from './chronicle';
import type { Country } from './country';
import { drifted } from './reefs';
import { Ecosystem, type Landing, type Moment } from './ecosystem';

export type Asked =
  | { do: 'begin'; seed: number; country: Country; landings: Landing[]; from: Moment | null }
  | { do: 'until'; tick: number }
  | { do: 'land'; landings: Omit<Landing, 'at'>[]; after: number[] } // each so many steps from now
  | { do: 'recall'; from: Moment | null; until: number }; // what was lived before, and the moment it leads to
export type Told = { lived: Lived } | { landed: Landing[] } | { seen: Lived['sight'] } | { recalled: Moment };

const here = self as unknown as { onmessage: (e: MessageEvent<Asked>) => void; postMessage: (v: Told) => void };
const PATIENCE = 40; // milliseconds of living between two looks at what is asked
let begun: { seed: number; country: Country; landings: Landing[] } | null = null;
let life: Generator<Lived, never>;
let island: Ecosystem;
let until = 0;
let waiting = false;
let past: { e: Ecosystem; until: number } | null = null;

const fresh = (from: Moment | null): Ecosystem => {
  const e = new Ecosystem(begun!.seed, begun!.country, begun!.landings, {}, drifted(begun!.seed, begun!.country));
  return from ? e.restore(from) : e;
};

function go(): void {
  waiting = false;
  const stop = performance.now() + PATIENCE;
  while (performance.now() < stop) {
    if (past) {
      if (past.e.tick >= past.until) {
        here.postMessage({ recalled: past.e.save() });
        past = null;
        continue;
      }
      past.e.step();
      if (past.e.tick % EACH === 0) here.postMessage({ seen: sight(past.e) });
    } else if (island.tick < until) here.postMessage({ lived: life.next().value });
    else return;
  }
  wake();
}
function wake(): void {
  if (!waiting) setTimeout(go);
  waiting = true;
}

here.onmessage = ({ data }) => {
  if (data.do === 'begin') {
    begun = data;
    island = fresh(data.from);
    life = live(island);
  } else if (data.do === 'until') until = Math.max(until, data.tick);
  else if (data.do === 'recall') past = { e: fresh(data.from), until: data.until };
  else {
    const landed = data.landings.map((l, k) => ({ ...l, at: island.tick + data.after[k]! }));
    begun!.landings.push(...landed); // the island reads the same list
    here.postMessage({ landed });
  }
  wake();
};
