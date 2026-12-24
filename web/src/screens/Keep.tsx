// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { useEffect, useState } from 'react';
import { type Individual, Refusal, api, photoUrl } from '../api';
import type { Tree } from '../drawing/plan';
import { Link, Picture, PhotoButton, Trouble, Waiting, useSize, useWork } from '../pieces';
import { island } from '../place';
import { file, load } from '../studio';
import { useWords } from '../words';
import { photosOf } from './Pool';
import { SignIn } from './SignIn';

type ShapeName = 'screen' | 'phone' | 'square' | 'a4' | 'a3' | 'photo';
const SHAPES: Record<Exclude<ShapeName, 'photo'>, [number, number]> = {
  screen: [2560, 1600],
  phone: [1290, 2796],
  square: [2400, 2400],
  a4: [3508, 2480],
  a3: [4960, 3508],
};

type Subject = { image: Individual; photos: string[] };

export function Keep({ image }: { image: string }) {
  const t = useWords();
  const [subject, setSubject] = useState<Subject | null>(null);
  const [name, setName] = useState('');
  const [kept, setKept] = useState(false);
  const [shape, setShape] = useState<ShapeName>('screen');
  const [own, setOwn] = useState<[number, number]>([3, 2]);
  const [ref, stage] = useSize<HTMLDivElement>();
  const { busy, trouble, work } = useWork();
  const [asked, setAsked] = useState(false); // to sign in, before the image can be kept

  const show = async (s: Subject): Promise<void> => {
    if (s.photos[0]) {
      const canvas = await load(s.photos[0]);
      setOwn([canvas.width, canvas.height]);
      setShape('photo');
    }
    setSubject(s);
  };

  useEffect(() => {
    let gone = false;
    void work(async () => {
      const [family, shelf] = await Promise.all([api.family(image), api.kept().catch(() => [])]);
      if (gone) return;
      const found = shelf.find((k) => k.id === image);
      setName(found?.name ?? '');
      setKept(!!found);
      const itself = family.images[0]!;
      await show({ image: itself, photos: photosOf(family.photos, [itself]) });
    });
    return () => void (gone = true);
    // eslint-disable-next-line
  }, [image]);

  const save = (): void =>
    void work(async () => {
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

  const filter = !!subject?.photos.length;
  const [w, h] = shape === 'photo' ? own : SHAPES[shape];
  const names: ShapeName[] = filter ? ['photo'] : (Object.keys(SHAPES) as ShapeName[]);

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
            onChange={(e) => {
              setName(e.target.value);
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
          <Trouble with={trouble} />
          {filter && (
            <>
              <h3>{t.another}</h3>
              <PhotoButton onPhoto={another} />
            </>
          )}
          <h3>{t.take}</h3>
          <div className="shapes" role="group">
            {names.map((n) => {
              const [a, b] = n === 'photo' ? own : SHAPES[n];
              const s = 40 / Math.sqrt(a * b);
              return (
                <button key={n} aria-pressed={n === shape} onClick={() => setShape(n)}>
                  <span style={{ width: a * s, height: b * s }} />
                  {t.shapes[n]}
                </button>
              );
            })}
          </div>
          <p className="size">{t.size(w, h, shape === 'a4' || shape === 'a3')}</p>
          <button className="quiet" disabled={busy} onClick={download}>
            {t.download}
          </button>
        </section>
      )}
      {!subject && <Trouble with={trouble} />}
      <Waiting when={busy} />
    </main>
  );
}
