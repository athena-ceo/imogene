// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { useEffect, useState } from 'react';
import { type Individual, Refusal, api, photoUrl } from '../api';
import type { Tree } from '../drawing/plan';
import { type Tone, propose, tone } from '../naming';
import { Link, Picture, PhotoButton, Switch, Trouble, Waiting, useMe, useSize, useWork } from '../pieces';
import { type Place, cameFrom, island, menagerie } from '../place';
import { ShareButton, canShare, onIphone, rememberSigns, signs } from '../sharing';
import { file, load, picture, pixels } from '../studio';
import { type Language, languageOf, useWords } from '../words';
import { photosOf } from './Pool';
import { SignIn } from './SignIn';

const SHAPES = {
  screen: [2560, 1600],
  phone: [1290, 2796],
  square: [2400, 2400],
  a4: [3508, 2480],
  a3: [4960, 3508],
} satisfies Record<string, [number, number]>;
type Shape = keyof typeof SHAPES;

type Subject = { image: Individual; photos: string[] };

export function Keep({ image }: { image: string }) {
  const t = useWords();
  const [subject, setSubject] = useState<Subject | null>(null);
  const { me } = useMe();
  const [typed, setTyped] = useState<string | null>(null); // the name, once it is the person's own
  const [seen, setSeen] = useState<{ tone: Tone; taken: string[] } | null>(null);
  const [evoked, setEvoked] = useState<Partial<Record<Language, string>>>({});
  const [kept, setKept] = useState(false);
  const [shape, setShape] = useState<Shape>('screen');
  const [own, setOwn] = useState<[number, number]>([3, 2]); // the size of the photo, which a filter keeps
  const [ref, stage] = useSize<HTMLDivElement>();
  const { busy, trouble, work } = useWork();
  const [signed, setSigned] = useState(signs);
  const [from] = useState(cameFrom);
  const [asked, setAsked] = useState(false); // to sign in, before the image can be kept

  const show = async (s: Subject): Promise<void> => {
    if (s.photos[0]) {
      const canvas = await load(s.photos[0]);
      setOwn([canvas.width, canvas.height]);
    }
    setSubject(s);
  };

  useEffect(() => {
    let gone = false;
    void work(async () => {
      const [family, shelf] = await Promise.all([api.family(image), api.kept().catch(() => [])]);
      if (gone) return;
      const found = shelf.find((k) => k.id === image);
      setTyped(found?.name ?? null);
      setKept(!!found);
      const itself = family.images[0]!;
      const photos = photosOf(family.photos, [itself]);
      if (!found) setSeen({ tone: tone(await pixels(itself.tree, photos)), taken: shelf.map((k) => k.name) });
      if (gone) return;
      await show({ image: itself, photos });
    });
    return () => void (gone = true);
    // eslint-disable-next-line
  }, [image]);

  const touch = matchMedia('(pointer: coarse)').matches;
  const filter = !!subject?.photos.length;
  const language = languageOf(t);
  const evokes = evoked[language];
  const proposed = !seen || !subject ? '' : evokes && !seen.taken.includes(evokes) ? evokes : propose(t.naming, subject.image.tree, seen.tone, image, seen.taken);
  const name = typed ?? proposed;

  // Claude looks at it for a better name. Nothing waits for that, and an image made from a photo is not shown
  const wanted = !!subject && !!seen && !filter && !!me?.words && typed === null && evokes === undefined;
  useEffect(() => {
    if (!wanted) return;
    let gone = false;
    api.evoke(image, language, picture(subject!.image.tree)).then(
      (found) => gone || setEvoked((e) => ({ ...e, [language]: found.name })),
      () => gone || setEvoked((e) => ({ ...e, [language]: '' })),
    );
    return () => void (gone = true);
    // eslint-disable-next-line
  }, [wanted, language]);

  const save = (): void =>
    void work(async () => {
      setTyped(name);
      try {
        await api.keep(image, name);
      } catch (e) {
        if (!(e instanceof Refusal) || e.code !== 'account_needed') throw e;
        return setAsked(true);
      }
      setAsked(false);
      setKept(true);
    });

  const another = (f: File): void =>
    void work(async () => {
      const added = await api.addPhoto(f);
      await show({ image: subject!.image, photos: subject!.photos.with(0, photoUrl(added.id)) });
    });

  const [w, h] = filter ? own : SHAPES[shape];

  const download = (): void =>
    void work(async () => {
      const blob = await file(subject!.image.tree as Tree, w, h, subject!.photos);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${name || 'Imogene'}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    });

  if (asked && subject) return <SignIn beside={subject.image} photos={subject.photos} onDone={save} />;

  const k = Math.min((stage.width - 20) / w, (stage.height - 20) / h);
  return (
    <main className="keep">
      {subject && <Back from={from} image={subject.image} />}
      <div className="stage" ref={ref}>
        {subject && k > 0 && (
          <div className="frame" style={{ width: w * k, height: h * k }}>
            <Picture tree={subject.image.tree} width={w * k} height={h * k} photos={subject.photos} />
          </div>
        )}
      </div>
      {subject && (
        <section className="side">
          <input
            className="name"
            aria-label={t.name}
            placeholder={t.untitled}
            maxLength={60}
            value={name}
            onFocus={() => setTyped(name)} // it changes no more under the person's hands
            onChange={(e) => {
              setTyped(e.target.value);
              setKept(false);
            }}
          />
          <button className="go" disabled={kept || busy} onClick={save}>
            {kept ? t.kept : filter ? t.keepFilter : t.keepIt}
          </button>
          {kept && (
            <Link className="quiet onward" to={island({ image })}>
              {t.island.put}
            </Link>
          )}
          {kept && (
            <Link className="quiet onward" to={island({ reshape: { from: image } })}>
              {t.island.reshape.with}
            </Link>
          )}
          {kept && (
            <Link className="quiet onward" to={{ ...menagerie(), wear: image }}>
              {t.menagerie.wearIt}
            </Link>
          )}
          <Trouble with={trouble} />
          {!filter && (
            <>
              <h3>{t.format}</h3>
              <div className="shapes" role="group" aria-label={t.format}>
                {(Object.keys(SHAPES) as Shape[]).map((n) => {
                  const [a, b] = SHAPES[n];
                  const s = 34 / Math.sqrt(a * b);
                  return (
                    <button key={n} aria-pressed={n === shape} onClick={() => setShape(n)}>
                      <span style={{ width: a * s, height: b * s }} />
                      {t.shapes[n]}
                    </button>
                  );
                })}
              </div>
            </>
          )}
          <div className="taking">
            {canShare() && (
              <ShareButton
                className="go second"
                label={touch ? t.saveOrShare : t.share}
                tree={subject.image.tree}
                photos={subject.photos}
                size={[w, h]}
                name={name}
                early={touch}
              />
            )}
            {!(canShare() && onIphone()) && (
              <button className="go second" disabled={busy} onClick={download}>
                {t.download}
              </button>
            )}
          </div>
          <p className="size">{t.size(w, h, !filter && (shape === 'a4' || shape === 'a3'))}</p>
          {!filter && canShare() && (
            <Switch
              on={signed}
              says={t.signs}
              onTurn={() => {
                rememberSigns(!signed);
                setSigned(!signed);
              }}
            />
          )}
          {filter && canShare() && <p className="size">{t.showsPhoto}</p>}
          {filter && (
            <>
              <h3>{t.another}</h3>
              <PhotoButton onPhoto={another} />
            </>
          )}
        </section>
      )}
      {!subject && <Trouble with={trouble} />}
      <Waiting when={busy} />
    </main>
  );
}

/** The way back to where the image was opened, or else to the evolution it grew in. */
function Back({ from, image }: { from: Place | null; image: Individual }) {
  const t = useWords();
  const names: Partial<Record<Place['screen'], string>> = { pool: t.backTo.evolution, garden: t.backTo.garden, playground: t.backTo.playground };
  const name = from && names[from.screen];
  return (
    <Link className="return" back={!!name} to={name ? from : { screen: 'pool', evolution: image.evolution, generation: image.generation, image: image.id }}>
      {name ?? t.backTo.evolution}
    </Link>
  );
}
