// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Keeps the life of someone's island on the server as it is lived. Whoever comes ashore is told at once; the rest now and
// then, since it would be lived again the same.
import { type Ashore, type Coat, type Dress, type Lives, Refusal, api } from '../../api';
import { chapter, type Lived, type Page, worth } from '../chronicle';
import type { Country } from '../country';
import type { Landing, Moment } from '../ecosystem';
import { mapped, packed, unmapped, unpacked } from '../packing';

const EVERY = 20_000; // milliseconds between two times that what was lived is sent

/** A creature that came ashore, by its name on the server. */
export type Settled = Landing & { creature: string };
export type Kept = { country?: Country; landings: (Settled & { skin: Dress })[]; pages: Page[]; moments: number[]; last: Moment | null; coats: Lives['coats'] };
export type Server = Pick<typeof api, 'landed' | 'lived' | 'chosen'>;

export async function recall({ land, landings, chapters, moments, last, coats }: Lives): Promise<Kept> {
  return { ...(land && { country: await unmapped(land.country) }), landings, pages: chapters.map((c) => c.page as Page), moments, last: last ? await unpacked(last.state) : null, coats };
}
export const fetched = async (tick: number): Promise<Moment> => unpacked(await api.moment(tick));

export class Keeper {
  private coming: { country: Country; landings: Settled[] }[] = [];
  private coats: Coat[] = [];
  private pages: Page[] = [];
  private chapters: Page[] = [];
  private last: Moment | null = null;
  private moments: number[];
  private known: number;
  private sent = 0;
  private sending: Promise<void> | null = null;

  /** `onTrouble` hears what goes wrong, and null when all is well again. */
  constructor({ landings, moments }: { landings: readonly Settled[]; moments: number[] }, private readonly seed: number, private readonly onTrouble: (r: Refusal | null) => void, private readonly server: Server = api, private readonly now = () => performance.now()) {
    this.known = landings.length;
    this.moments = moments;
    this.sent = now();
  }

  landed(landings: Settled[], country: Country): Promise<void> {
    this.coming.push({ landings, country });
    return this.flush();
  }

  /** What a kind wears from now on. */
  chosen(coat: Coat): Promise<void> {
    this.coats.push(coat);
    return this.flush();
  }

  lived({ page, moment }: Lived): void {
    this.pages.push(page);
    if (!moment) return;
    this.chapters.push(chapter(this.pages));
    this.pages = [];
    this.last = moment;
    if (this.now() - this.sent > EVERY) void this.flush();
  }

  /** Sends all there is to send. What cannot be sent now is sent the next time. */
  flush(): Promise<void> {
    return (this.sending ??= this.send().finally(() => (this.sending = null)));
  }

  private async send(): Promise<void> {
    this.sent = this.now();
    try {
      while (this.coming.length || this.coats.length || this.chapters.length) {
        const [next] = this.coming;
        if (next) {
          const landings = next.landings.map(({ creature, line, at, x, y, many, genes, mind }): Ashore => ({ creature, line, at, x, y, many, genes: [...genes], ...(mind && { mind }) }));
          await this.server.landed({ known: this.known, landings, ...(!this.known && { land: { seed: this.seed, country: await mapped(next.country) } }) });
          this.known += landings.length;
          this.coming.shift();
          continue;
        }
        const [coat] = this.coats;
        if (coat) {
          await this.server.chosen({ known: this.known, ...coat });
          this.coats.shift();
          continue;
        }
        const [chapters, last] = [[...this.chapters], this.last!];
        const moments = worth([...this.moments, last.tick]);
        await this.server.lived({ known: this.known, chapters: chapters.map((page) => ({ tick: page.tick, page })), last: { tick: last.tick, state: await packed(last) }, moments });
        this.moments = moments;
        this.chapters.splice(0, chapters.length);
      }
      this.onTrouble(null);
    } catch (e) {
      if (!(e instanceof Refusal)) console.error(e);
      this.onTrouble(e instanceof Refusal ? e : new Refusal('unexpected'));
    }
  }
}
