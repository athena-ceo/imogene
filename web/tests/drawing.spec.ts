// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The drawing library in a real browser, on this computer's graphics card.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, type Page, test } from '@playwright/test';
import type { Bench } from '../src/bench';
import type { Tree } from '../src/drawing/plan';
import { breed, read } from '../tools/genome.mjs';

declare global {
  interface Window {
    bench: Bench;
    engine: InstanceType<Bench['Engine']>;
  }
}

test.beforeEach(async ({ page }) => {
  await page.goto('/bench.html');
  await page.waitForFunction(() => window.bench);
  await page.evaluate(() => {
    // a made-up photo with large shapes and fine detail
    const c = document.createElement('canvas');
    [c.width, c.height] = [400, 300];
    const g = c.getContext('2d')!;
    const sky = g.createLinearGradient(0, 0, 0, 300);
    sky.addColorStop(0, '#7fb2d9');
    sky.addColorStop(1, '#f3d9c4');
    g.fillStyle = sky;
    g.fillRect(0, 0, 400, 300);
    g.fillStyle = '#ee6a4d';
    g.beginPath();
    g.arc(130, 110, 60, 0, 7);
    g.fill();
    g.fillStyle = '#123c50';
    for (let i = 0; i < 20; i++) g.fillRect(220 + i * 8, 120 + ((i * 37) % 60), 5, 180);
    window.engine = new window.bench.Engine();
    window.engine.setPhotos([c]);
  });
});

/** The mean difference between the two ways of drawing, for each expression, and any problem reported. The images are
 * compared by blocks of so many dots: Chrome rounds a little differently in the shaders it saved from an earlier page,
 * and a photo bent by a Julia set, which magnifies any rounding, then has other dots here and there in the same picture. */
const compare = (page: Page, trees: Tree[], block = 1): Promise<{ apart: number[]; problem: number }> =>
  page.evaluate(async ([treesText, block]) => {
    const trees = JSON.parse(treesText) as Tree[];
    const { engine } = window;
    await engine.prepare(trees.slice(0, 100));
    const [w, h] = [64, 48];
    engine.sheet(trees, w, h, 8);
    const tiles = engine.read(trees.length, w, h, 8);
    const apart = trees.map((t, i) => {
      engine.large(t, w, h);
      const gaps = new Map<number, number>();
      engine.read(1, w, h, 1)[0]!.forEach((v, k) => {
        const [x, y] = [(k >> 2) % w, Math.floor((k >> 2) / w)];
        const place = (Math.floor(y / block) * w + Math.floor(x / block)) * 4 + (k % 4);
        gaps.set(place, (gaps.get(place) ?? 0) + v - tiles[i]![k]!);
      });
      return [...gaps.values()].reduce((s, v) => s + Math.abs(v), 0) / (w * h * 3 * 255);
    });
    return { apart, problem: engine.problem() };
  }, [JSON.stringify(trees), block] as const);

test('every gene and every conversion draws, in both ways alike', async ({ page }) => {
  const samples = await page.evaluate(() => {
    const { GENES } = window.bench.catalogue;
    const simple = { number: ['noise', 2, 7], place: ['turn', ['here'], 1], colour: { rgb: [0.9, 0.4, 0.3] }, picture: ['photo'], truth: ['>', ['x'], 0.5] } as const;
    const out: [string, unknown][] = [];
    for (const [name, g] of Object.entries(GENES)) {
      if (name === 'form' || name === 'inner' || g.within) continue;
      const args = g.takes.map((t) => (typeof t === 'object' ? (t.whole ? Math.round((t.min + t.max) / 2) : (t.min + t.max) / 2) : t === 'T' ? simple.number : simple[t]));
      out.push([name, ['free', [name, ...args]]]);
      // in the free form anything may feed anything
      for (const [i, t] of g.takes.entries()) {
        if (typeof t === 'object' || t === 'T') continue;
        for (const [type, other] of Object.entries(simple)) if (type !== t) out.push([`${name} fed a ${type}`, ['free', [name, ...args.with(i, other as never)]]]);
      }
    }
    return out;
  });
  expect(samples.length).toBeGreaterThan(150);
  const { apart, problem } = await compare(page, samples.map((s) => s[1] as Tree));
  expect(problem).toBe(0);
  expect(samples.map((s, i) => [s[0], apart[i]!] as const).filter(([, d]) => d > 0.01)).toEqual([]);
});

const CONTROL = [
  '(image (form (if (passes (noise 0.9 8) 0.5 0.12) (veins 4 6) (seeds 12 137.508 0.6))) (light (relief form 0.5 2)) (colour (if (> form 0.5) teal coral)))',
  '(image (form (at (cells 3 4) (if (and (> x 0.4) (not (> y 0.6))) (turn here 1) (zoom here 2)))) (light 0.9) (colour (palette form navy teal gold)))',
  '(free (look (if (or (> x 0.6) (> y 0.6)) photo (edges photo))))',
  '(image (form (at (noise 1.3 7) (repeat (warp here (noise 1.2 3) (noise 1.2 5)) 3))) (light (relief form 0.5 2)) (colour (palette form midnightblue teal aquamarine)))',
  '(image (form (echoes (cells 1.6 6) (zoom (turn here 0.5) 1.9) 4 0.6)) (light (relief form 0.5 2)) (colour (palette inner midnightblue teal aquamarine)))',
  '(image (form (escape (warp (square here) (at x start) (at y start)) 16)) (light 0.9) (colour (palette form navy teal gold)))',
  '(image (form (with (add it (at it (zoom here 2.5))) (cells 2 6))) (light (relief form 0.5 2)) (colour (palette form navy teal gold)))',
];

test('choices, repeats and names draw in both ways alike', async ({ page }) => {
  const { apart, problem } = await compare(page, read(CONTROL));
  expect(problem).toBe(0);
  expect(CONTROL.filter((_, i) => apart[i]! > 0.01)).toEqual([]);
});

for (const photos of [0, 1, 2])
  test(`images from ${['chance', 'a photo', 'two photos'][photos]} draw in both ways alike`, async ({ page }) => {
    const images = breed(100, 31, ['--photos', String(photos)]);
    const { apart, problem } = await compare(page, images.map((i) => i.tree), 8);
    expect(problem).toBe(0);
    expect(images.map((i, k) => [i.text, apart[k]!] as const).filter(([, d]) => d > 0.02)).toEqual([]);
  });

test('a filter bred on one photo gives another image on another photo', async ({ page }) => {
  const [tree] = read(['(image (form (tone (growth (tone photo) 0 5))) (light 0.8) (colour (look (blur photo 0.03))))']);
  const same = await page.evaluate((treeText) => {
    const tree = JSON.parse(treeText) as Tree;
    const { engine } = window;
    const draw = (): string => (engine.sheet([tree], 64, 48, 1), engine.read(1, 64, 48, 1)[0]!.join());
    const [one, again] = [draw(), draw()];
    const other = document.createElement('canvas');
    [other.width, other.height] = [300, 300];
    other.getContext('2d')!.fillRect(0, 0, 150, 300);
    engine.setPhotos([other]);
    return { again: one === again, other: one === draw() };
  }, JSON.stringify(tree));
  expect(same).toEqual({ again: true, other: false });
});

test('a small image and a large one are the same picture', async ({ page }) => {
  const trees = breed(24, 33).map((i) => i.tree);
  const apart = await page.evaluate((treesText) => {
    const trees = JSON.parse(treesText) as Tree[];
    const { engine, bench } = window;
    const look = (t: Tree, w: number, h: number) => (engine.sheet([t], w, h, 1), bench.checks.measure(engine.read(1, w, h, 1)[0]!, w, h));
    return trees.map((t) => bench.checks.difference(look(t, 96, 72), look(t, 480, 360)));
  }, JSON.stringify(trees));
  expect(apart.sort((a, b) => a - b)[Math.floor(apart.length * 0.8)]).toBeLessThan(0.05);
});

// Drawn once and kept: a change to a gene's code that alters an image must be seen, and then accepted with UPDATE_PICTURES=1.
test('known images still look as they did', async ({ page }) => {
  const file = fileURLToPath(new URL('pictures.json', import.meta.url));
  const known: { text: string; print?: number[] }[] = JSON.parse(readFileSync(file, 'utf8'));
  const trees = read(known.map((k) => k.text));
  const prints = await page.evaluate((treesText) => {
    const trees = JSON.parse(treesText) as Tree[];
    window.engine.sheet(trees, 96, 72, 4);
    return window.engine.read(trees.length, 96, 72, 4).map((p) => [...window.bench.checks.measure(p, 96, 72).print]);
  }, JSON.stringify(trees));
  if (process.env.UPDATE_PICTURES) writeFileSync(file, `[\n${known.map((k, i) => JSON.stringify({ text: k.text, print: prints[i]!.map((v) => +v.toFixed(3)) })).join(',\n')}\n]\n`);
  else
    known.forEach((k, i) => {
      expect(k.print, 'no picture is kept yet: run once with UPDATE_PICTURES=1').toBeDefined();
      const apart = Math.sqrt(k.print!.reduce((s, v, j) => s + (v - prints[i]![j]!) ** 2, 0) / k.print!.length);
      expect(apart, k.text).toBeLessThan(0.02);
    });
  expect(existsSync(file)).toBe(true);
});

test('a new generation appears in under half a second', async ({ page }) => {
  const broods = [41, 42, 43, 44, 45].map((s) => breed(30, s).map((i) => i.tree));
  const size = [960, 720];
  const times = await page.evaluate(([broodsText, w, h]) => {
    const broods = JSON.parse(broodsText as string) as Tree[][];
    const { engine, bench } = window;
    const { measure, fault } = bench.checks;
    const show = document.createElement('canvas').getContext('2d')!;
    return broods.map((trees) => {
      const start = performance.now();
      engine.sheet(trees, 48, 36, 6);
      const kept: Tree[] = [];
      const looks: ReturnType<typeof measure>[] = [];
      engine.read(trees.length, 48, 36, 6).forEach((p, i) => {
        const look = measure(p, 48, 36);
        if (kept.length < 12 && !fault(look, looks)) {
          kept.push(trees[i]!);
          looks.push(look);
        }
      });
      engine.sheet(kept, w as number, h as number, 4);
      show.drawImage(engine.canvas, 0, 0);
      show.getImageData(0, 0, 1, 1);
      engine.read(1, 2, 2, 1);
      return Math.round(performance.now() - start);
    });
  }, [JSON.stringify(broods), ...size]);
  console.log(`generations of 12 at ${size.join(' × ')}, in ms, the first with everything to prepare: ${times.join(', ')}`);
  const usual = times.sort((a, b) => a - b)[Math.floor(times.length / 2)]!;
  expect(usual).toBeLessThan(500);
});

test('one can tell whether an image still shows its photo', async ({ page }) => {
  const seen = [
    '(free (look photo))',
    '(free (look (engraving photo 0.04 1)))',
    '(free (look (strokes photo 0.04 1)))',
    '(image (form (tone photo)) (light (relief form 0.3 1)) (colour (palette form navy teal gold)))',
  ];
  const lost = [
    '(image (form (noise 3 7)) (light (relief form 0.3 1)) (colour (palette form navy teal gold)))',
    '(image (form (shell 4.957 10.686 1)) (light (relief form 0.3 1)) (colour (dissolve gold teal form)))',
    '(free (at (look photo) (warp (warp here (noise 5 1) (noise 5 2)) (noise 4 3) (noise 4 4))))',
  ];
  const marks = await page.evaluate((text) => {
    const { engine, bench } = window;
    return bench.survey(engine, JSON.parse(text) as Tree[], 1, 0.75).looks.map((l) => l.photo!);
  }, JSON.stringify(read([...seen, ...lost])));
  marks.slice(0, seen.length).forEach((m, i) => expect(m, seen[i]).toBeGreaterThan(0.7));
  marks.slice(seen.length).forEach((m, i) => expect(m, lost[i]).toBeLessThan(0.62));
});

test('a smooth sky has no streaks, for a returning visitor too', async ({ context }) => {
  const [sky] = read(['(image (form (noise 0.736 881)) (light (relief form 0.251 4.862)) (colour rosybrown))']);
  // Chrome prepares the shaders on the first page, and reuses what it saved on the next ones
  for (let visit = 0; visit < 3; visit++) {
    const page = await context.newPage();
    await page.goto('/bench.html');
    await page.waitForFunction(() => window.bench);
    const apart = await page.evaluate((treeText) => {
      const engine = new window.bench.Engine();
      const [w, h] = [448, 344];
      const tree = JSON.parse(treeText) as Tree;
      engine.sheet([tree], w, h, 1);
      const small = engine.read(1, w, h, 1)[0]!;
      engine.large(tree, w, h);
      const large = engine.read(1, w, h, 1)[0]!;
      return small.reduce((s, v, i) => s + Math.abs(v - large[i]!), 0) / small.length;
    }, JSON.stringify(sky));
    expect(apart, `visit ${visit + 1}`).toBeLessThan(0.5);
    await page.close();
  }
});

test('diffusion goes from spots to holes, and coral spreads from its points', async ({ page }) => {
  await page.goto('/bench.html');
  await page.waitForFunction(() => window.bench);
  const picture = (g: string) => `(free (tone ${g}))`;
  const trees = read(['(diffusion 0.5 -1 5 3)', '(diffusion 0.5 0 5 3)', '(diffusion 0.5 1 5 3)', '(reef 0.8 1 3.5 5)', '(reef 0.8 5 3.5 5)'].map(picture));
  const [spots, labyrinth, holes, one, five] = await page.evaluate((all) => {
    const engine = new window.bench.Engine();
    const list = JSON.parse(all) as Tree[];
    engine.sheet(list, 160, 100, list.length);
    // how much of the image lies nearer its brightest value than its darkest
    return engine.read(list.length, 160, 100, list.length).map((px) => {
      const values = Array.from({ length: px.length / 4 }, (_, i) => px[i * 4]!);
      const [low, high] = [Math.min(...values), Math.max(...values)];
      if (high - low < 60) throw new Error('nothing grew');
      return values.filter((v) => v > (low + high) / 2).length / values.length;
    });
  }, JSON.stringify(trees));
  expect(spots).toBeLessThan(0.4);
  expect(labyrinth).toBeGreaterThan(spots! + 0.05);
  expect(holes).toBeGreaterThan(labyrinth! + 0.05);
  expect(one).toBeGreaterThan(0.03);
  expect(five).toBeGreaterThan(one!);
});

test('effects do to a photo what a photographer expects', async ({ page }) => {
  const formulas = ['(look photo)', '(exposure (look photo) 0)', '(contrast (look photo) 1)', '(saturate (look photo) 1)', '(warmth (look photo) 0)', '(exposure (look photo) 1)', '(contrast (look photo) 2)', '(saturate (look photo) 0)', '(warmth (look photo) 1)', '(warmth (look photo) -1)', '(sharpen photo 0.01 2)', '(focus photo 1 0.05)', '(focus photo 0 0.05)'];
  // the light of a photo with nothing but effects leaves it as it is
  const trees = read([...formulas.map((f) => `(free ${f})`), '(image (form (tone photo)) (light 0.9) (colour (look photo)))']);
  const seen = await page.evaluate((text) => {
    const trees = JSON.parse(text) as Tree[];
    const [w, h] = [200, 150];
    window.engine.sheet(trees, w, h, 5);
    const all = window.engine.read(trees.length, w, h, 5);
    return all.map((p) => {
      let [apart, warm, colour, change] = [0, 0, 0, 0];
      for (let i = 0; i < p.length; i += 4) {
        const [r, g, b] = [p[i]!, p[i + 1]!, p[i + 2]!];
        apart += (Math.abs(r - all[0]![i]!) + Math.abs(g - all[0]![i + 1]!) + Math.abs(b - all[0]![i + 2]!)) / 3;
        warm += r - b;
        colour += Math.max(r, g, b) - Math.min(r, g, b);
        if (i >= 4) change += Math.abs(g - p[i - 3]!);
      }
      return Object.fromEntries(Object.entries({ apart, warm, colour, change, ...window.bench.checks.measure(p, w, h) }).filter(([, v]) => typeof v === 'number').map(([k, v]) => [k, ['light', 'contrast'].includes(k) ? v : (v as number) / (w * h)]));
    }) as Record<string, number>[];
  }, JSON.stringify(trees));
  const [plain, noStops, noContrast, noColour, noWarmth, lighter, stronger, grey, warm, cool, sharp, focused, soft, unlit] = seen as [Record<string, number>, ...Record<string, number>[]];
  for (const same of [noStops, noContrast, noColour, noWarmth, focused, unlit]) expect(same!.apart).toBeLessThan(1.5);
  expect(lighter!.light).toBeGreaterThan(plain.light! + 0.05);
  expect(stronger!.contrast).toBeGreaterThan(plain.contrast! * 1.1);
  expect(grey!.colour).toBeLessThan(1);
  expect(warm!.warm).toBeGreaterThan(plain.warm! + 10);
  expect(cool!.warm).toBeLessThan(plain.warm! - 10);
  expect(sharp!.change).toBeGreaterThan(plain.change! * 1.15);
  expect(soft!.change).toBeLessThan(plain.change! * 0.8);
});

test('stripes follow the contours of a value, or cross them', async ({ page }) => {
  // the contours of x run up and down
  const trees = read(['(stripes x 0 4 3)', '(stripes x 1.57 4 3)', '(stripes y 0 4 3)'].map((g) => `(free (tone ${g}))`));
  const upright = await page.evaluate((text) => {
    const [w, h] = [160, 160];
    window.engine.sheet(JSON.parse(text) as Tree[], w, h, 3);
    // how much more the image changes from side to side than from top to bottom
    return window.engine.read(3, w, h, 3).map((p) => {
      let [across, up] = [0, 0];
      for (let y = 0; y < h - 1; y++)
        for (let x = 0; x < w - 1; x++) {
          const v = p[(y * w + x) * 4]!;
          across += Math.abs(p[(y * w + x + 1) * 4]! - v);
          up += Math.abs(p[((y + 1) * w + x) * 4]! - v);
        }
      return across / up;
    });
  }, JSON.stringify(trees));
  expect(upright[0]).toBeGreaterThan(2);
  expect(upright[1]).toBeLessThan(0.5);
  expect(upright[2]).toBeLessThan(0.5);
});

test('seed heads and shell pigment are whole at every setting and distance', async ({ page }) => {
  const settings = [0, 0.5, 1];
  const between = (low: number, high: number, at: number): number => low + (high - low) * at;
  const genes = settings.flatMap((a) =>
    settings.flatMap((b) => [
      `(seeds ${between(5, 22, a)} ${between(136.5, 138.5, b)} ${between(0, 1, b)})`,
      `(chevrons ${between(1, 6, a)} ${between(0.4, 2.5, b)} 5)`,
      `(tents ${between(0.8, 4, a)} ${1 + 998 * b})`,
    ]),
  );
  const far = ['(seeds 22 137.508 0)', '(chevrons 6 2.5 5)', '(tents 4 5)'].map((g) => `(at ${g} (zoom (zoom (zoom (zoom here 2.5) 2.5) 2.5) 2.5))`);
  const seen = await page.evaluate((text) => {
    const trees = JSON.parse(text) as Tree[];
    const [w, h] = [96, 72];
    window.engine.sheet(trees, w, h, 6);
    const problem = window.engine.problem();
    return { problem, contrasts: window.engine.read(trees.length, w, h, 6).map((p) => window.bench.checks.measure(p, w, h).contrast) };
  }, JSON.stringify(read([...genes, ...far].map((g) => `(free (grey ${g}))`))));
  expect(seen.problem).toBe(0);
  seen.contrasts.slice(0, genes.length).forEach((c, i) => expect(c, genes[i]).toBeGreaterThan(0.08));
});

test('paint keeps the colours of a photo, a pen its darkness, and tissue draws it too', async ({ page }) => {
  const trees = read([
    '(free (look photo))',
    '(free (strokes photo 0.06 7))',
    '(free (engraving photo 0.05 7))',
    '(free (tone (diffusion (gate (tone photo) 0.45) 0 3 7)))',
  ]);
  const seen = await page.evaluate((treesText) => {
    const c = document.createElement('canvas');
    [c.width, c.height] = [400, 300];
    const g = c.getContext('2d')!;
    g.fillStyle = '#1b2f6b';
    g.fillRect(0, 0, 200, 300);
    g.fillStyle = '#f0d8a0';
    g.fillRect(200, 0, 200, 300);
    window.engine.setPhotos([c]);
    const [w, h] = [200, 150];
    // the mean colour of the dark half and of the light one
    return (JSON.parse(treesText) as Tree[]).map((t) => {
      window.engine.large(t, w, h);
      const p = window.engine.read(1, w, h, 1)[0]!;
      return [0, 110].map((from) => {
        const sum = [0, 0, 0];
        for (let y = 0; y < h; y++) for (let x = from; x < from + 90; x++) sum.forEach((_, k) => (sum[k]! += p[(y * w + x) * 4 + k]! / (90 * h * 255)));
        return sum;
      });
    });
  }, JSON.stringify(trees));
  const [photo, paint, pen, tissue] = seen as number[][][];
  photo!.forEach((half, i) => half.forEach((v, k) => expect(Math.abs(v - paint![i]![k]!)).toBeLessThan(0.05)));
  expect(pen![1]![0]! - pen![0]![0]!).toBeGreaterThan(0.4);
  expect(tissue![1]![0]! - tissue![0]![0]!).toBeGreaterThan(0.1);
});

test('a second photo is seen beside the first, and the first stands in when it is gone', async ({ page }) => {
  const trees = read(['(free (look photo))', '(free (look photo2))', '(free (look (strokes photo2 0.06 7)))']);
  const seen = await page.evaluate((treesText) => {
    const trees = JSON.parse(treesText) as Tree[];
    const plain = (colour: string, w: number, h: number): HTMLCanvasElement => {
      const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
      const g = c.getContext('2d')!;
      g.fillStyle = colour;
      g.fillRect(0, 0, w, h);
      return c;
    };
    const middle = (): string[] => (window.engine.sheet(trees, 40, 30, 3), window.engine.read(3, 40, 30, 3).map((p) => (p[2420]! > 128 ? 'red' : 'blue')));
    window.engine.setPhotos([plain('#f00', 400, 300), plain('#00f', 200, 500)]);
    const two = middle();
    window.engine.setPhotos([plain('#f00', 400, 300)]);
    return [two, middle()];
  }, JSON.stringify(trees));
  expect(seen).toEqual([['red', 'blue', 'blue'], ['red', 'red', 'red']]);
});

/** Images with every pattern that grows, and others from chance, each as it moves. */
const MOVING = [
  '(image (form (tone (growth (noise 1.2 7) 5 12))) (light (relief form 0.5 2)) (colour (palette form maroon coral antiquewhite)))',
  '(image (form (tone (diffusion (noise 0.9 5) 0.1 6 21))) (light 0.9) (colour (palette form saddlebrown sandybrown oldlace)))',
  '(image (form (tone (stripes (noise 0.9 5) 0 6 8))) (light 0.9) (colour (palette form black slategray ivory)))',
  '(image (form (tone (reef (noise 1.2 9) 4 5 17))) (light (relief form 0.5 2)) (colour (palette form midnightblue coral mistyrose)))',
  '(image (form (tone (growth (tone photo) 0 5))) (light 0.9) (colour (dissolve (look photo) teal form)))',
];
for (const rhythm of ['wander', 'breathe', 'beat'] as const)
  test(`an image sets off as it is when still, then moves: ${rhythm}`, async ({ page }) => {
    const trees = [...read(MOVING), ...breed(8, 43).map((i) => i.tree), ...breed(5, 42, ['--photos', '1']).map((i) => i.tree)];
    const seen = await page.evaluate(
      async ([treesText, rhythm]) => {
        const { engine, bench } = window;
        const living = new bench.LivingEngine();
        const photo = document.createElement('canvas');
        [photo.width, photo.height] = [400, 300];
        const g = photo.getContext('2d')!;
        g.fillStyle = '#7fb2d9';
        g.fillRect(0, 0, 400, 300);
        g.fillStyle = '#ee6a4d';
        g.fillRect(60, 40, 150, 180);
        engine.setPhotos([photo]);
        living.setPhotos([photo]);
        const [w, h] = [192, 144];
        const motion = { rhythm, pace: 0.6, reach: 0.8 } as const;
        const look = (e: InstanceType<Bench['Engine']>) => bench.checks.measure(e.read(1, w, h, 1)[0]!, w, h);
        const out = [];
        for (const tree of JSON.parse(treesText) as Tree[]) {
          engine.large(tree, w, h);
          const still = look(engine);
          living.settle();
          const at = (t: number) => (living.moment(bench.motion.moved(tree, motion, t), t, { ticks: 12, stir: 0.006 }, w, h), look(living));
          const first = at(0);
          let far = 0;
          let last = first;
          let jump = 0;
          for (let t = 1; t <= 90; t++) {
            const now = at(t / 30);
            jump = Math.max(jump, bench.checks.difference(last, now));
            far = Math.max(far, bench.checks.difference(first, now));
            last = now;
          }
          out.push({ still: bench.checks.difference(still, first), far, jump });
        }
        return { out, problem: living.problem() };
      },
      [JSON.stringify(trees), rhythm] as const,
    );
    expect(seen.problem).toBe(0);
    for (const [i, { still, far, jump }] of seen.out.entries()) {
      expect(still, `image ${i} is not the still one at first`).toBeLessThan(0.01);
      expect(far, `image ${i} hardly moves`).toBeGreaterThan(0.012);
      expect(jump, `image ${i} jumps`).toBeLessThan(0.03);
    }
  });

test('an engine given back while it prepares an image leaves it there', async ({ page }) => {
  const tree = ['image', ['form', ['shell', 4.957, 10.686, 1]], ['light', 0.9], ['colour', ['grey', ['form']]]];
  const said = await page.evaluate(async (text) => {
    const { engine } = window;
    const ready = engine.prepare([JSON.parse(text)]).then(() => 'done', String);
    engine.release();
    return ready;
  }, JSON.stringify(tree));
  expect(said).toBe('done');
});
