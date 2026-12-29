// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The gene library: every gene with a live image, and one of them open with its settings.
import { type ReactNode, useEffect, useState } from 'react';
import { type Sample, api } from '../api';
import { type Reading, partAt, splice, takes } from '../draft';
import { isSetting } from '../drawing/catalogue';
import type { Tree } from '../drawing/plan';
import { Formula } from '../Explained';
import { membrane, outline } from '../membrane';
import { Link, Picture, SAMPLE, Trouble, useSize, useWork } from '../pieces';
import { go } from '../place';
import { Sides } from './Garden';
import { useLeftHere, useSign } from '../trail';
import { useWords } from '../words';

const SMALL = { width: 132, height: 102 };
const SEED = 999;

/** The settings of a gene, as sliders. A seed is only drawn again. */
export function Settings({ part, onChange }: { part: Tree; onChange: (i: number, v: number) => void }) {
  const t = useWords();
  const own = takes(part).map((s, i) => [s, i, (part as Tree[])[i + 1] as number] as const);
  const sliders = own.flatMap(([s, i, v]): ReactNode[] =>
    isSetting(s) && !s.seed
      ? [
          <label key={i}>
            <span>{t.settings[s.name!]}</span>
            <span aria-hidden="true">{+v.toFixed(2)}</span>
            <input type="range" min={s.min} max={s.max} step={s.whole ? 1 : 10 ** Math.floor(Math.log10((s.max - s.min) / 50))} value={v} onChange={(e) => onChange(i, +e.target.valueAsNumber.toPrecision(4))} />
          </label>,
        ]
      : [],
  );
  const seed = own.find(([s]) => isSetting(s) && s.seed);
  if (!sliders.length && !seed) return null;
  return (
    <div className="settings">
      {sliders}
      {seed && (
        <button className="quiet" onClick={() => onChange(seed[1], 1 + Math.floor(Math.random() * SEED))}>
          {t.play.another}
        </button>
      )}
    </div>
  );
}

const reading = (s: Sample): Reading => ({ text: s.formula, tree: s.tree, places: s.places });

export function Genes({ gene }: { gene: string | null }) {
  const t = useWords();
  const [families, setFamilies] = useState<Awaited<ReturnType<typeof api.genes>>>([]);
  const { trouble, work } = useWork();
  useEffect(() => void work(async () => setFamilies(await api.genes())), []);
  const open = families.flatMap((f) => f.genes).find((g) => g.gene === gene);
  useSign(open ? { tree: open.tree, photos: [SAMPLE] } : null);
  return (
    <main className="library">
      <Sides at="genes" />
      <Trouble with={trouble} />
      {open && <Open key={open.gene} sample={open} />}
      {families.map((f) => (
        <section key={f.name} className="kind" aria-label={t.families[f.name]![0]}>
          <div>
            <h2>{t.families[f.name]![0]}</h2>
            <p>{t.families[f.name]![1]}</p>
          </div>
          <div className="samples">
            {f.genes.map((g) => (
              <Link key={g.gene} to={{ screen: 'genes', gene: g.gene }} className="sample" {...(g.gene === gene && { 'aria-current': 'page' as const })}>
                <span className="organism" style={{ borderRadius: outline(membrane(g.gene), 0.8) }}>
                  <Picture later tree={g.tree} {...SMALL} photos={[SAMPLE]} />
                </span>
                {g.gene}
              </Link>
            ))}
          </div>
        </section>
      ))}
    </main>
  );
}

function Open({ sample }: { sample: Sample }) {
  const t = useWords();
  const [example, setExample] = useLeftHere('example', reading(sample));
  const [ref, { width }] = useSize<HTMLDivElement>();
  const { busy, trouble, work } = useWork();
  const change = (i: number, v: number): void => setExample((now) => splice(now, `${sample.path}.${i}`, String(v), v) ?? now);
  const play = (): void =>
    void work(async () => {
      await api.write({ text: example.text, step: true });
      go({ screen: 'playground' });
    });
  return (
    <section className="open" aria-label={sample.gene}>
      <div ref={ref}>
        <div className="organism" style={{ borderRadius: outline(membrane(sample.gene), 0.55) }}>
          <Picture tree={example.tree} width={width} height={width / 1.3} photos={[SAMPLE]} />
        </div>
      </div>
      <div>
        <h2>{sample.gene}</h2>
        <p>{t.genes.about[sample.gene]}.</p>
        <Settings part={partAt(example.tree, sample.path)!} onChange={change} />
        <Formula text={example.text} part={example.places[sample.path]} photos={[SAMPLE]} />
        <button className="go" disabled={busy} onClick={play}>
          {t.genes.open}
        </button>
        <Trouble with={trouble} />
      </div>
    </section>
  );
}
