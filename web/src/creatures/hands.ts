// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Work done away from the page, which goes on moving meanwhile.

type Hand<Made> = { worker: Worker; busy: ((made: Made) => void) | null };
type Job<Wish, Made> = { wish: Wish; done: (made: Made) => void };

/** Several hands at once, or none where a page may not have them: then it does the work itself, between two moments. */
export class Hands<Wish, Made> {
  private hands: Hand<Made>[] = [];
  private waiting: Job<Wish, Made>[] = [];
  private alone = false;

  /** `serve` does what each of them does. */
  constructor(make: () => Worker, private readonly serve: (wish: Wish) => Made, many = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) - 2))) {
    const surrender = (): void => {
      if (this.alone) return;
      this.alone = true;
      for (const h of this.hands) h.worker.terminate();
      this.hands = [];
      void this.byItself();
    };
    try {
      for (let i = 0; i < many; i++) {
        const hand: Hand<Made> = { worker: make(), busy: null };
        hand.worker.onmessage = ({ data }: MessageEvent<Made>) => {
          const done = hand.busy;
          hand.busy = null;
          this.next();
          done?.(data);
        };
        hand.worker.onerror = surrender;
        this.hands.push(hand);
      }
    } catch {
      surrender();
    }
  }

  /** What someone waits for goes `first`. */
  ask(wish: Wish, first = false): Promise<Made> {
    return new Promise((done) => {
      this.waiting[first ? 'unshift' : 'push']({ wish, done });
      if (this.alone) void this.byItself();
      else this.next();
    });
  }

  private given: Job<Wish, Made>[] = [];
  private next(): void {
    for (const h of this.hands) {
      if (h.busy) continue;
      const job = this.waiting.shift();
      if (!job) return;
      this.given.push(job);
      h.busy = (made) => {
        this.given.splice(this.given.indexOf(job), 1);
        job.done(made);
      };
      h.worker.postMessage(job.wish);
    }
  }

  private working = false;
  private async byItself(): Promise<void> {
    this.waiting.unshift(...this.given.splice(0));
    if (this.working) return;
    this.working = true;
    for (let job = this.waiting.shift(); job; job = this.waiting.shift()) {
      await new Promise((r) => setTimeout(r, 30));
      job.done(this.serve(job.wish));
    }
    this.working = false;
  }
}
