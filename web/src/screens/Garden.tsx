// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { type FormEvent, useEffect, useState } from 'react';
import { type Why, type Glimpse, type Kept, type Photo, api, photoUrl } from '../api';
import { membrane, outline } from '../membrane';
import { PhotoMenu } from '../menu/photo';
import { Link, Picture, Switch, Trouble, Waiting, useMe, useSize, useWork } from '../pieces';
import { photoOf } from '../photo';
import { type Place, go, pond } from '../place';
import { type Spot, plant } from '../plant';
import { useWords } from '../words';
import { Leave } from './Leave';
import { photosOf } from './Pool';
import { knows } from '../guest';
import { SignIn } from './SignIn';
import { CHANCE } from './Start';

/** Everything a person has grown and kept. It needs an account. */
export function Garden({ kept }: { kept: boolean }) {
  const { me } = useMe();
  if (!me) return <main />;
  if (!me.email) return <Outside why="garden" />;
  return (
    <main className="garden">
      <Greeting />
      <Sides at={kept ? 'kept' : 'evolutions'} />
      {kept ? <Shelf /> : <Plants />}
    </main>
  );
}

/** Everything there is about images: what one grew, what one kept, and what they are made of. */
export function Sides({ at }: { at: 'evolutions' | 'kept' | 'genes' | 'pond' | 'playground' | 'start' }) {
  const t = useWords();
  const sides = { evolutions: [{ screen: 'garden', kept: false }, t.evolutions], kept: [{ screen: 'garden', kept: true }, t.keptOnes], genes: [{ screen: 'genes', gene: null }, t.genes.title], pond: [pond(), t.pond.tab], playground: [{ screen: 'playground' }, t.play.title] } satisfies Record<Exclude<typeof at, 'start'>, [Place, string]>;
  return (
    <nav className="tabs sides-of">
      {Object.entries(sides).map(([side, [to, name]]) => (
        <Link key={side} to={to} aria-current={side === at ? 'page' : undefined}>
          {name}
        </Link>
      ))}
      {at !== 'start' && at !== 'playground' && (
        <Link className="go fresh" to={{ screen: 'start' }}>
          {t.start}
        </Link>
      )}
    </nav>
  );
}

/** Whoever has no garden yet sees the last image they grew beside the way in. */
export function Outside({ why }: { why: Why }) {
  const [last, setLast] = useState<{ tree: Kept['tree']; formula: string; photos: string[] } | null>(null);
  useEffect(() => {
    const chance = { tree: CHANCE, formula: '', photos: [] };
    void api.garden().then(
      ([e]) => {
        const image = e?.stem.at(-1)?.images[0];
        setLast(image ? { ...image, photos: photosOf(e!.photos, [image]) } : chance);
      },
      () => setLast(chance),
    );
  }, []);
  return last ? <SignIn why={why} beside={last} photos={last.photos} /> : <main />;
}

function Plants() {
  const t = useWords();
  const [found, setFound] = useState<Glimpse[] | null>(null);
  const { busy, trouble, work } = useWork();
  const [ref, { width, height }] = useSize<HTMLDivElement>();
  useEffect(() => void work(async () => setFound(await api.garden())), []); // eslint-disable-line
  const plot = found && (width < 700 ? 190 : Math.max(190, Math.min(340, width / found.length)));
  return (
    <div className="plants" ref={ref}>
      <Trouble with={trouble} />
      {found && !found.length && (
        <div className="empty">
          <p>{t.nothingGrows}</p>
        </div>
      )}
      {!!plot && height > 0 && <div className="plots">{found!.map((e) => <Plant key={e.id} e={e} width={plot} height={height} />)}</div>}
      <Waiting when={busy} />
    </div>
  );
}

function Plant({ e, width, height }: { e: Glimpse; width: number; height: number }) {
  const t = useWords();
  const { trouble, work } = useWork();
  const [name, setName] = useState(e.name);
  const [saved, setSaved] = useState(e.name);
  const { spots, paths } = plant(e.stem, e.id, width, height);
  const photos = photosOf(e.photos, e.stem.flatMap((s) => s.images));
  // the last generation may not have been looked at yet: its flower is the nearest one that was
  const flower = e.stem.findLast((s) => s.images.length)?.images[0];
  const open = (s: Spot): void => go({ screen: 'pool', evolution: e.id, generation: s.last ? null : s.id, image: null });
  const rename = (): void =>
    void work(async () => {
      if (name.trim() === saved) return;
      await api.change(e.id, { name });
      setSaved(name.trim());
    });
  return (
    <section className="plant" style={{ width, height }} aria-label={name || t.untitled}>
      <svg aria-hidden="true">
        {paths.map((d) => (
          <path key={d} d={d} />
        ))}
      </svg>
      {spots.map((s, n) => {
        const image = s.last ? flower : e.stem[n]!.images[0];
        return (
          <button
            key={s.id}
            className="grown"
            aria-label={s.last ? t.goOn(name || t.untitled) : t.generation(n + 1)}
            style={{ left: s.x - s.size / 2, top: s.y - s.size / 2, width: s.size, height: s.size, borderRadius: outline(membrane(s.id)), zIndex: s.last ? 3 : 2 }}
            onClick={() => open(s)}
          >
            {image && <Picture tree={image.tree} width={s.size} height={s.size} photos={photos} />}
          </button>
        );
      })}
      <div className="label">
        <input
          aria-label={t.name}
          placeholder={t.untitled}
          maxLength={60}
          value={name}
          onChange={(x) => setName(x.target.value)}
          onBlur={rename}
          onKeyDown={(x) => x.key === 'Enter' && x.currentTarget.blur()}
        />
        <span>{t.generations(e.stem.length)}</span>
        <Trouble with={trouble} />
      </div>
    </section>
  );
}

function Shelf() {
  const t = useWords();
  const [kept, setKept] = useState<Kept[] | null>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [touched, setTouched] = useState<Photo | null>(null); // the photo whose menu is there
  const { busy, trouble, work } = useWork();
  const [ref, { width }] = useSize<HTMLDivElement>();
  useEffect(
    () =>
      void work(async () => {
        const [k, p] = await Promise.all([api.kept(), api.photos()]);
        setKept(k.filter((i) => !photoOf(i))); // they are below, with the other photos
        setPhotos(p);
      }),
    [], // eslint-disable-line
  );
  const columns = width < 700 ? 2 : 4;
  const column = width / (columns + 0.2);
  return (
    <div className="shelfful">
      <Trouble with={trouble} />
      {kept && !kept.length && <p>{t.nothingKept}</p>}
      <div className="keepsakes" ref={ref}>
        {width > 0 &&
          kept?.map((k, n) => {
            const w = column * (0.78 + ((n * 7) % 5) * 0.035);
            const h = w * (k.filter ? 0.667 : 0.77);
            const inset = n % columns === 0 && Math.floor(n / columns) % 2 ? column * 0.2 : 0;
            return (
              <figure key={k.id} style={{ width: column, marginLeft: inset }}>
                <button
                  aria-label={k.name || t.untitled}
                  style={{ width: w, height: h, borderRadius: outline(membrane(k.id)) }}
                  onClick={() => go({ screen: 'keep', image: k.id })}
                >
                  <Picture tree={k.tree} width={w} height={h} photos={photosOf(k.photos, [k])} />
                </button>
                <figcaption>
                  <b>{k.name || t.untitled}</b>
                  {k.filter && <span>{t.filter}</span>}
                </figcaption>
              </figure>
            );
          })}
      </div>
      {photos.length > 0 && (
        <section className="photos">
          <h3>{t.photos}</h3>
          <div className="keepsakes">
            {photos.map((p, n) => (
              <figure key={p.id}>
                <button type="button" aria-label={t.photo(n + 1)} aria-pressed={p === touched} onClick={() => setTouched(p === touched ? null : p)}>
                  <img src={photoUrl(p.id)} alt="" loading="lazy" />
                </button>
              </figure>
            ))}
          </div>
        </section>
      )}
      {touched && (
        <div className="foot-menu">
          <PhotoMenu key={touched.id} id={touched.id} name={t.photo(photos.indexOf(touched) + 1)} onShut={() => setTouched(null)} onLeft={() => (setTouched(null), setPhotos((all) => all.filter((x) => x.id !== touched.id)))} />
        </div>
      )}
      <Waiting when={busy} />
    </div>
  );
}

/** Who the garden belongs to, and what they like to be called. */
function Greeting() {
  const t = useWords();
  const { me, setMe } = useMe();
  const [name, setName] = useState<string | null>(null); // while it is being changed
  const [leaving, setLeaving] = useState(false);
  const { busy, trouble, work } = useWork();
  const signOut = (): void =>
    void work(async () => {
      await api.signOut();
      knows('garden'); // the way in that they see next is not one they asked for
      setMe({ ...me!, email: null, name: '', admin: false, followed: false }); // together, so that no page loads for someone who may no longer see it
      go({ screen: 'home' });
    });
  const change = (e: FormEvent): void => {
    e.preventDefault();
    void work(async () => {
      setMe(await api.rename(name!));
      setName(null);
    });
  };
  if (name !== null)
    return (
      <form className="greeting" onSubmit={change}>
        <label>
          {t.yourName}
          <input autoFocus autoComplete="name" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setName(null)} />
        </label>
        <button className="quiet" disabled={busy}>
          {t.keep}
        </button>
        <Trouble with={trouble} />
      </form>
    );
  return (
    <div className="greeting">
      <h2>{me!.name ? t.welcome(me!.name) : t.garden}</h2>
      <button className="leave" onClick={() => setName(me!.name)}>
        {me!.name ? t.changeName : t.addName}
      </button>
      {/* whoever looks after the people stays, or nobody could */}
      {!me!.admin && (
        <button className="leave" onClick={() => setLeaving(true)}>
          {t.leaveForGood}
        </button>
      )}
      <button className="leave" onClick={signOut}>
        {t.signOut}
      </button>
      {/* nobody looks at whoever looks after the people */}
      {(!me!.admin || me!.followed) && <Switch on={me!.followed} says={me!.followed ? `${t.follow.short} ${t.follow.off}` : t.follow.short} disabled={busy} onTurn={() => void work(async () => setMe(await api.follow(!me!.followed)))} />}
      <Trouble with={trouble} />
      {leaving && <Leave onStay={() => setLeaving(false)} />}
    </div>
  );
}
