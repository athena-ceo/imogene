// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// One image, its formula and its tree. Changing any of them changes the others, and the server keeps every step.
import { useEffect, useRef, useState } from 'react';
import { type Draft, type Pair, type Picture as Img, Refusal, api } from '../api';
import { Saver, type Reading, alone, colourOf, core, hexOf, nameOf, nearest, partAt, partUnder, relaid, splice, twigs, without } from '../draft';
import { type Tree, isCall } from '../drawing/plan';
import { carry, flat, spoken } from '../formula';
import { membrane, outline } from '../membrane';
import { FormulaField, Link, Picture, PhotoButton, Trouble, Waiting, useMe, useSize, useWork } from '../pieces';
import { go, pond } from '../place';
import { Sides } from './Garden';
import { useSign } from '../trail';
import { explain, useWords } from '../words';
import { Settings } from './Genes';
import { photosOf } from './Pool';
import { beginWith, firstOf } from './Start';

const SHAPE = 1.3;
const PAUSE = 1500; // milliseconds after which more of the same is another step
const CALM = 300; // and before what fits is looked up again
const NONE: Pair = [null, null];
type Kind = 'type' | 'one' | `slide ${string}`;

export function Playground() {
  const t = useWords();
  const { me } = useMe();
  const [draft, setDraft] = useState<Omit<Draft, 'reading' | 'text'> | null>(null);
  const [text, setText] = useState('');
  const [reading, setReading] = useState<Reading | null>(null); // of the last text that could be read
  const [chosen, setChosen] = useState('0.0');
  const [picked, setSee] = useState<'tree' | 'formula'>('tree');
  const { busy, trouble, work } = useWork();
  const [lost, setLost] = useState<Refusal | null>(null); // why the last change could not be saved
  const [stage, { width }] = useSize<HTMLDivElement>();
  const [written, { width: line }] = useSize<HTMLDivElement>(); // the editor itself may be hidden, on a phone
  const now = useRef({ text });
  now.current = { text };
  const last = useRef<{ kind: Kind; at: number }>({ kind: 'one', at: 0 });

  /** What the server says of a text, whatever its layout here. */
  const hold = (d: Draft, laid: string): void => {
    setDraft({ ...d, mistake: d.mistake && { ...d.mistake, at: d.mistake.at && carry(d.text, laid, d.mistake.at) } });
    if (!d.reading) return;
    const { tree, places } = d.reading;
    setReading(relaid({ text: d.text, tree, places }, laid));
    setChosen((path) => nearest(tree, path));
  };
  const answered = (d: Draft): void => {
    setLost(null);
    if (spoken(d.text) === spoken(now.current.text)) hold(d, now.current.text);
  };
  const saver = useRef<Saver>(null);
  saver.current ??= new Saver(api.write, (d) => heard.current(d), (e) => setLost(e instanceof Refusal ? e : new Refusal('unexpected')));
  const heard = useRef(answered);
  heard.current = answered;

  const say = (next: string): void => {
    now.current.text = next;
    setText(next);
  };
  const show = (d: Draft): void => {
    say(d.text);
    hold(d, d.text);
  };
  /** The same words in another layout: nothing to save. */
  const lay = (laid: string): void => {
    setReading((r) => (r?.text === text ? relaid(r, laid) : r));
    setDraft((d) => d?.mistake?.at ? { ...d, mistake: { ...d.mistake, at: carry(text, laid, d.mistake.at) } } : d);
    say(laid);
  };
  useEffect(() => {
    let gone = false;
    void work(async () => {
      const d = await api.draft();
      if (!gone) show(d);
    });
    return () => void (gone = true);
    // eslint-disable-next-line
  }, []);

  const save = (next: string, kind: Kind, photos = draft!.photos): void => {
    const step = kind === 'one' || kind !== last.current.kind || Date.now() - last.current.at > PAUSE;
    last.current = { kind, at: Date.now() };
    say(next);
    saver.current!.put({ text: next, photos, image: draft!.image, step });
  };
  const become = ({ text: formula, tree }: { text: string; tree: Tree }): void => {
    if (reading?.text !== now.current.text) return; // what is being typed is not lost
    setReading({ text: formula, tree, places: {} });
    setChosen(nearest(tree, chosen));
    save(formula, 'one');
  };
  const slide = (path: string, value: string, part: Tree): void => {
    const next = reading?.text === now.current.text && splice(reading, path, value, part);
    if (!next) return;
    setReading(next);
    save(next.text, `slide ${path}`);
  };

  const undo = (): void =>
    void work(async () => {
      await saver.current!.idle();
      last.current = { kind: 'one', at: 0 };
      show(await api.undo());
    });
  const photo = (file: File): void =>
    void work(async () => {
      const { id } = await api.addPhoto(file);
      const photos: Pair = [id, draft!.photos[1]];
      setDraft((d) => d && { ...d, photos });
      save(text, 'one', photos);
    });
  const breed = (): void =>
    void work(async () => {
      await saver.current!.idle();
      const own = photos.length ? draft!.photos.filter((p) => p !== null) : [];
      await beginWith(await firstOf({ origin: 'formula', formula: text, photos: own, image: draft!.image ?? undefined }, draft!.photos));
    });
  const keep = (): void =>
    void work(async () => {
      await saver.current!.idle();
      go({ screen: 'keep', image: (await api.plant()).image });
    });

  const photos = draft && reading ? photosOf(draft.photos, [{ formula: reading.text }]) : [];
  useSign(reading ? { tree: reading.tree, photos } : null);
  const wrong = draft?.mistake && text !== reading?.text ? draft.mistake : null;
  const place = reading?.text === text ? reading.places[chosen] : undefined;
  const see = draft && !reading ? 'formula' : picked; // without a tree, there is only what is written
  const usable = !!reading && !wrong && !busy;
  return (
    <main className="playground" data-see={see}>
      <Sides at="playground" />
      <div className="whole" ref={stage}>
        {reading && (
          <div className="organism" style={{ borderRadius: outline(membrane('playground'), 0.5) }}>
            <Picture tree={reading.tree} width={width} height={width / SHAPE} photos={photos} />
          </div>
        )}
      </div>
      <div className="see tabs">
        {(['tree', 'formula'] as const).map((s) => (
          <button key={s} aria-pressed={s === see} onClick={() => setSee(s)}>
            {s === 'tree' ? t.play.tree : t.formula}
          </button>
        ))}
      </div>
      <Limbs reading={reading} chosen={chosen} pair={draft?.photos ?? NONE} onChoose={setChosen} />
      <div className="written" ref={written}>
        <FormulaField
          text={text}
          width={line}
          mark={wrong?.at ?? place}
          wrong={!!wrong}
          onType={(next) => save(next, 'type')}
          onLay={lay}
          onUndo={() => draft?.undo && !busy && undo()}
          onCaret={(caret) => {
            if (reading?.text === text && Object.keys(reading.places).length) setChosen(partUnder(reading, caret));
          }}
        />
        <p className="trouble" role="status">
          {wrong && explain(t, new Refusal('formula', wrong))}
          {wrong?.nearest && wrong.at && (
            <button className="quiet" onClick={() => save(text.slice(0, wrong.at![0]) + wrong.nearest + text.slice(wrong.at![1]), 'one')}>
              {t.play.use(wrong.nearest)}
            </button>
          )}
        </p>
        <Trouble with={trouble ?? lost} />
      </div>
      <div className="does">
        {photos.length > 0 && me?.email && <PhotoButton onPhoto={photo} />}
        <button className="go" disabled={!usable} onClick={breed}>
          {t.play.breed}
        </button>
        <button className="quiet" disabled={!usable} onClick={keep}>
          {t.keep}
        </button>
        <button className="quiet" disabled={!draft?.undo || busy} onClick={undo}>
          {t.play.undo}
        </button>
      </div>
      {reading && draft && <Tray reading={reading} chosen={chosen} pair={draft.photos} image={draft.image} inert={!!wrong} onSlide={slide} onBecome={become} />}
      <Waiting when={busy} />
    </main>
  );
}

/** The formula as a tree of images, growing to the right on ribbed stems. */
function Limbs({ reading, chosen, pair, onChoose }: { reading: Reading | null; chosen: string; pair: Pair; onChoose: (path: string) => void }) {
  const t = useWords();
  const [ref, { width }] = useSize<HTMLDivElement>();
  const small = width < 500;
  const [dx, dy, w, h, left] = small ? [106, 80, 72, 54, 40] : [132, 77, 84, 54, 70];
  const all = reading ? twigs(reading.tree) : [];
  const height = Math.max(0, ...all.map((l) => l.y)) * dy + h + 54;
  const across = left + Math.max(0, ...all.map((l) => l.x)) * dx + w + 24;
  const at = (l: { x: number; y: number }): [number, number] => [left + l.x * dx, l.y * dy + 30];
  return (
    <div className="limbs" ref={ref} role="group" aria-label={t.play.tree}>
      <div style={{ width: across, height }}>
        <svg viewBox={`0 0 ${across} ${height}`} aria-hidden="true">
          {all.map((l) => {
            const [x, y] = at(l);
            const [px, py] = l.from ? [at(l.from)[0] + w, at(l.from)[1] + h / 2] : [0, height / 2];
            const d = `M${px} ${py}C${px + (x - px) * 0.55} ${py} ${px + (x - px) * 0.45} ${y + h / 2} ${x} ${y + h / 2}`;
            const own = l.path.startsWith(`${chosen}.`) ? ' own' : '';
            return (
              <g key={l.path}>
                <path className={`bough${own}`} d={d} />
                <path className={`ribs${own}`} d={d} />
              </g>
            );
          })}
        </svg>
        {all.map((l) => {
          const [x, y] = at(l);
          const name = nameOf(l.tree);
          return (
            <div key={l.path} className={isCall(l.tree) ? 'twig' : 'twig plain'} style={{ left: x, top: y, width: w }}>
              {!l.from && all.length > 0 && l.path.includes('.') && <i>{(reading!.tree as Tree[] as [string, ...[string, Tree][]])[+l.path[0]! + 1]![0]}</i>}
              <button aria-pressed={l.path === chosen} onClick={() => onChoose(l.path)}>
                <span className="organism" style={{ borderRadius: outline(membrane(l.path), 0.8) }}>
                  <Part whole={reading!.tree} path={l.path} width={w} height={h} pair={pair} />
                </span>
                {name}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** A part seen by itself. It is drawn again only when what it shows has changed. */
function Part({ whole, path, width, height, pair }: { whole: Tree; path: string; width: number; height: number; pair: Pair }) {
  const tree = alone(whole, path);
  const kept = useRef(tree);
  if (JSON.stringify(kept.current) !== JSON.stringify(tree)) kept.current = tree;
  // a place is seen on the photo, also in an image that has none
  return <Picture later tree={kept.current} width={width} height={height} photos={photosOf(pair, [{ formula: 'photo' }])} />;
}

/** The chosen part: its settings, and the whole image with each gene that fits there. */
function Tray({ reading, chosen, pair, image, inert, onSlide, onBecome }: { reading: Reading; image: string | null; inert: boolean; chosen: string; pair: Pair; onSlide: (path: string, value: string, part: Tree) => void; onBecome: (next: { text: string; tree: Tree }) => void }) {
  const t = useWords();
  const [around, setAround] = useState(false);
  const [fits, setFits] = useState<(Img & { gene: string })[]>([]);
  const [alone, setAlone] = useState<string | null>(null); // the part that could live in the pond, as it is written
  const [inPond, setInPond] = useState<{ of: string; symbiont: string } | null>(null);
  const { busy, trouble, work } = useWork();
  const row = useRef<HTMLDivElement>(null);
  const formula = flat(reading.text);
  const second = !!pair[1];
  const key = `${chosen} ${formula}`;
  useEffect(() => {
    let gone = false;
    const look = async (): Promise<void> => {
      const found = await api.offers(formula, chosen, around).catch(() => ({ genes: [], alone: false }));
      if (gone) return;
      setFits(found.genes.filter((f) => second || f.gene !== 'photo2'));
      setAlone(found.alone ? key : null);
    };
    const timer = setTimeout(() => void look(), CALM);
    return () => {
      gone = true;
      clearTimeout(timer);
    };
  }, [formula, chosen, around, second]);
  useEffect(() => {
    setFits([]);
    row.current?.scrollTo({ left: 0 });
  }, [chosen, around]);

  const part = partAt(reading.tree, chosen);
  if (part === undefined) return null;
  const inside = core(reading.tree, chosen);
  const less = inside ? without(reading, chosen, inside) : null; // nothing until the server has read the last change
  const colour = typeof part === 'object' && !isCall(part) ? part : null;
  return (
    <section className="tray" inert={inert}>
      <div className="picked-part">
        <h2>{nameOf(part)}</h2>
        {isCall(part) && <p>{t.genes.about[part[0]]}.</p>}
        <Settings part={part} onChange={(i, v) => onSlide(`${chosen}.${i}`, String(v), v)} />
        {typeof part === 'number' && (
          <div className="settings">
            <label>
              <span>{t.play.value}</span>
              <input type="range" min={0} max={1} step={0.01} value={part} onChange={(e) => onSlide(chosen, e.target.value, e.target.valueAsNumber)} />
            </label>
          </div>
        )}
        {colour && (
          <input
            type="color"
            aria-label={t.play.colour}
            value={`#${hexOf(colour.rgb)}`}
            onChange={(e) => {
              const c = colourOf(e.target.value.slice(1));
              onSlide(chosen, c.text, c.tree);
            }}
          />
        )}
        {inside && (
          <button className="quiet" disabled={!less} onClick={() => onBecome(less!)}>
            {t.play.takeAway}
          </button>
        )}
        {alone === key &&
          (inPond?.of === key ? (
            <Link className="quiet" to={pond(inPond.symbiont)}>
              {t.pond.isIn}
            </Link>
          ) : (
            <button className="quiet" disabled={busy} onClick={() => void work(async () => setInPond({ of: key, symbiont: (await api.putIn(formula, chosen, image)).symbiont }))}>
              {t.pond.putIn}
            </button>
          ))}
        <Trouble with={trouble} />
      </div>
      <div>
        <div className="tabs" role="group">
          <button aria-pressed={!around} onClick={() => setAround(false)}>
            {t.play.instead}
          </button>
          <button aria-pressed={around} onClick={() => setAround(true)}>
            {t.play.around}
          </button>
        </div>
        <div className="fits" ref={row} role="group" aria-label={around ? t.play.around : t.play.instead}>
          {fits.map((f) => (
            <button key={f.gene} className="sample" title={t.genes.about[f.gene]} onClick={() => onBecome({ text: f.formula, tree: f.tree })}>
              <span className="organism" style={{ borderRadius: outline(membrane(f.gene), 0.7) }}>
                <Picture later tree={f.tree} width={112} height={86} photos={photosOf(pair, [f])} />
              </span>
              {f.gene}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
