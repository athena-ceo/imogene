// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Naming an image, keeping it, and taking it away: under the image when it is alone in its flower, and on its own page.
import { type ReactNode, useEffect, useState } from 'react';
import { type Individual, Refusal, api, photoUrl } from '../api';
import { Offers } from '../journey/Offers';
import { type Tone, propose, tone } from '../naming';
import { Link, PhotoButton, Switch, Trouble, Waiting, useMe, useWork } from '../pieces';
import { island, menagerie } from '../place';
import { stir } from '../pond';
import { ShareButton, canShare, downloads, rememberSigns, sharing, signs } from '../sharing';
import { file, load, picture, pixels } from '../studio';
import { hosted } from '../symbionts';
import { type Language, languageOf, useWords } from '../words';
import { SignIn } from './SignIn';

const FORMATS = {
  screen: [2560, 1600],
  phone: [1290, 2796],
  square: [2400, 2400],
  a4: [3508, 2480],
  a3: [4960, 3508],
} satisfies Record<string, [number, number]>;
type Format = keyof typeof FORMATS;

const GLANCE = 900; // milliseconds: an image that is only passed by is not named by Claude

export type Subject = { image: Individual; photos: string[]; shape: number };

/** What is known and said of one image. Of another one, it starts again. */
type State = {
  of: string | null;
  typed: string | null; // the name, once it is the person's own
  begun: boolean; // the person is in the field, which was empty: no name comes into it under their hands
  seen: { tone: Tone; taken: string[] } | null; // what a name is proposed from, once the person's own names are known
  evoked: Partial<Record<Language, string>>;
  kept: boolean;
  photo: { url: string } | null; // another photo that a filter is tried on
  size: [number, number] | null; // of the photo, which a filter keeps
  taking: 'download' | 'share' | null;
  asked: boolean; // to sign in, before the image can be kept
};
const fresh = (of: string | null): State => ({ of, typed: null, begun: false, seen: null, evoked: {}, kept: false, photo: null, size: null, taking: null, asked: false });

/** What stands under the image, how the image is to be shown meanwhile, and the way into a garden when keeping needs one. */
export function useTaking(subject: Subject | null): { bar: ReactNode; signIn: ReactNode; shape: number; photos: string[] } {
  const t = useWords();
  const { me } = useMe();
  const id = subject?.image.id ?? null;
  const [state, setState] = useState(() => fresh(id));
  if (state.of !== id) setState(fresh(id));
  const s = state.of === id ? state : fresh(id);
  // an answer that comes once another image is there changes nothing
  const set = (more: Partial<State> | ((now: State) => Partial<State>)): void =>
    setState((now) => (now.of === id ? { ...now, ...(typeof more === 'function' ? more(now) : more) } : now));
  const [format, setFormat] = useState<Format>('screen');
  const [signed, setSigned] = useState(signs);
  const { busy, trouble, work } = useWork();

  const photos = subject ? (s.photo ? subject.photos.with(0, s.photo.url) : subject.photos) : [];
  const filter = photos.length > 0;

  useEffect(() => {
    if (!subject) return;
    const { image } = subject;
    void work(async () => {
      if (photos[0]) {
        const { width, height } = await load(photos[0]);
        set({ size: [width, height] });
      }
      const shelf = await api.kept().catch(() => []);
      const found = shelf.find((k) => k.id === image.id);
      set((now) => (now.typed === null ? { typed: found?.name ?? null, kept: !!found } : {})); // what is written meanwhile stays
      if (!found) set({ seen: { tone: tone(await pixels(image.tree, photos)), taken: shelf.map((k) => k.name) } });
    });
    // eslint-disable-next-line
  }, [id]);

  const language = languageOf(t);
  const evokes = s.evoked[language];
  const proposed = !s.seen || !subject ? '' : evokes && !s.seen.taken.includes(evokes) ? evokes : propose(t.naming, subject.image.tree, s.seen.tone, subject.image.id, s.seen.taken);
  const name = s.begun ? '' : (s.typed ?? proposed);

  // Claude looks at it for a better name. Nothing waits for that, and an image made from a photo is not shown
  const wanted = !!subject && !!s.seen && !filter && !!me?.words && s.typed === null && evokes === undefined;
  useEffect(() => {
    if (!wanted) return;
    const { image } = subject!;
    const say = (found: string): void => set((now) => ({ evoked: { ...now.evoked, [language]: found } }));
    const soon = setTimeout(() => void api.evoke(image.id, language, picture(image.tree)).then((f) => say(f.name), () => say('')), GLANCE);
    return () => clearTimeout(soon);
    // eslint-disable-next-line
  }, [id, wanted, language]);

  if (!subject) return { bar: null, signIn: null, shape: 1, photos };
  const { image } = subject;
  const [w, h] = filter ? (s.size ?? [3, 2]) : FORMATS[format];

  const save = (): void =>
    void work(async () => {
      set({ typed: name });
      try {
        await api.keep(image.id, name);
      } catch (e) {
        if (!(e instanceof Refusal) || e.code !== 'account_needed') throw e;
        return set({ asked: true });
      }
      set({ asked: false, kept: true });
      void stir(hosted).catch(() => undefined); // it may have brought something that is worth keeping by itself
    });

  const another = (f: File): void =>
    void work(async () => {
      const added = await api.addPhoto(f);
      set({ photo: { url: photoUrl(added.id) }, size: [added.width, added.height] });
    });

  const download = (): void =>
    void work(async () => {
      const blob = await file(image.tree, w, h, photos);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${name || 'Imogene'}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    });

  /** Downloading and sharing first show in which format, and the image takes that shape. */
  const opens = (taking: 'download' | 'share', label: string): ReactNode => (
    <button type="button" className="quiet" aria-expanded={s.taking === taking} onClick={() => set({ taking: s.taking === taking ? null : taking })}>
      {label}
    </button>
  );
  const shares = sharing(t);
  const bar = (
    <>
      <input
        className="name"
        aria-label={t.name}
        placeholder={t.untitled}
        maxLength={60}
        value={name}
        onFocus={() => set(name ? { typed: name } : { begun: true })} // it changes no more under the person's hands
        onBlur={() => set({ begun: false })}
        onChange={(e) => set({ typed: e.target.value, begun: false, kept: false })}
        onKeyDown={(e) => e.key === 'Enter' && !s.kept && !busy && save()}
      />
      {s.kept ? (
        <p className="kept" role="status">
          {t.inGarden} <Link className="quiet" to={{ screen: 'garden', kept: true }}>{t.seeGarden}</Link>
        </p>
      ) : (
        <button type="button" className="go" disabled={busy} onClick={save}>
          {filter ? t.keepFilter : t.keepIt}
        </button>
      )}
      {downloads() && opens('download', t.download)}
      {canShare() && opens('share', shares)}
      {filter && <PhotoButton label={t.another} onPhoto={another} />}
      <Trouble with={trouble} />
      {s.kept && (
        <div className="onward">
          <Offers key={image.id} image={image.id} />
          <Link className="quiet" to={{ ...menagerie(), wear: image.id }}>
            {t.menagerie.wearIt}
          </Link>
          <Link className="quiet" to={island({ image: image.id })}>
            {t.island.put}
          </Link>
        </div>
      )}
      {s.taking && (
        <div className="taking">
          {!filter && (
            <div className="shapes" role="group" aria-label={t.format}>
              {(Object.keys(FORMATS) as Format[]).map((n) => {
                const [a, b] = FORMATS[n];
                const k = 22 / Math.sqrt(a * b);
                return (
                  <button type="button" key={n} aria-pressed={n === format} onClick={() => setFormat(n)}>
                    <span style={{ width: a * k, height: b * k }} />
                    {t.shapes[n]}
                  </button>
                );
              })}
            </div>
          )}
          <p className="size">{t.size(w, h, !filter && (format === 'a4' || format === 'a3'))}</p>
          {s.taking === 'share' && filter && <p className="size">{t.showsPhoto}</p>}
          {s.taking === 'share' && !filter && (
            <Switch
              on={signed}
              says={t.signs}
              onTurn={() => {
                rememberSigns(!signed);
                setSigned(!signed);
              }}
            />
          )}
          {s.taking === 'share' ? (
            <ShareButton className="go" label={shares} tree={image.tree} photos={photos} size={[w, h]} name={name} />
          ) : (
            <button type="button" className="go" disabled={busy} onClick={download}>
              {t.download}
            </button>
          )}
        </div>
      )}
      <Waiting when={busy} />
    </>
  );
  return { bar, signIn: s.asked ? <SignIn beside={image} photos={photos} onDone={save} /> : null, shape: s.taking || filter ? w / h : subject.shape, photos };
}
