// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// One symbiont, beside the warm pond: what it is, where it came from, and the image or the animal that takes it in.
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { type Kept, type Living, api } from '../api';
import { useFaces } from '../creatures/faces';
import { type Guest, crested, hosting } from '../creatures/guests';
import { type Home, type Kind, callIt, dressOf, keyOf, nursery, remember, whole } from '../creatures/home';
import { genesOf } from '../creatures/genes';
import { choice, course } from '../epithets';
import { Formula } from '../Explained';
import { membrane, outline } from '../membrane';
import { calm } from '../mover';
import { photoOf } from '../photo';
import { Picture, SureButton, Trouble, useGathered, useSize, useWork } from '../pieces';
import { go, menagerie } from '../place';
import { Told, Worded } from '../Reading';
import { type Known, guestOf } from '../symbionts';
import type { Urge } from '../ecosystem/mind';
import { rule as told } from '../telling';
import { useWords } from '../words';
import { photosOf } from './Pool';

const NONE: string[] = [];
export const AROUND = 4; // images and animals shown around the one that is open
/** How many of each are shown there: two and two, or more of one where the other has fewer. */
export const split = (images: number, animals: number): { images: number; animals: number } => {
  const some = Math.min(animals, Math.max(AROUND / 2, AROUND - images));
  return { images: Math.min(images, AROUND - some), animals: some };
};

type Homely = { home: Home | null; setHome: (h: Home) => void; kinds: Kind[] };
type Opened = Homely & { one: Known; name: string; animals: Kind[]; onTakeOut: () => void };

/** What a body shape or a behaviour does, in a living thing and then in an image. */
function Said({ one: { rule, urge } }: { one: Known }) {
  const t = useWords();
  const { shaped, shapes, chooses } = t.pond.epithets;
  return (
    <>
      <Does rule={rule!} urge={urge} shaped={shaped} />
      <p className="fine">
        {t.pond.inImage} {urge ? chooses[choice(rule!)] : shapes(course(rule!))}
      </p>
    </>
  );
}
function Does({ rule, urge, shaped }: { rule: NonNullable<Known['rule']>; urge: Urge | ''; shaped: (c: ReturnType<typeof course>) => string }) {
  const { telling } = useWords().life.mind;
  return urge ? told(urge, rule, null, telling).map((s, k) => <p key={k}><Told said={s} /></p>) : <p>{shaped(course(rule))}</p>;
}

/** The line that an animal takes from a pattern, where it is read and as it is. */
function Line({ one, line }: { one: Known; line: number[] }) {
  const t = useWords();
  const points = line.map((v, k) => `${((k / (line.length - 1)) * 200).toFixed(1)},${(68 - 60 * v).toFixed(1)}`);
  return (
    <div className="across">
      <span style={{ borderRadius: outline(membrane(one.id), 0.6) }}>
        <Picture later tree={one.image.tree} width={132} height={99} photos={NONE} />
      </span>
      <div>
        <svg viewBox="0 0 200 74" preserveAspectRatio="none" aria-hidden="true">
          <path className="under" d={`M0,74L${points.join('L')}L200,74Z`} />
          <path d={`M${points.join('L')}`} vectorEffect="non-scaling-stroke" />
        </svg>
        <p className="fine">{t.pond.across}</p>
      </div>
    </div>
  );
}

/** What one is, where it came from, and what can be done with it. */
export function Open({ one, name, home, setHome, kinds, animals, onTakeOut }: Opened) {
  const t = useWords();
  const { busy, trouble, work } = useWork();
  const [line, setLine] = useState<Living[]>([]);
  const [putting, setPutting] = useState<'image' | 'animal' | null>(null);
  const guest = useMemo(() => guestOf(one), [one]);
  const title = useRef<HTMLHeadingElement>(null);
  // on a phone it is below the pond; where it is already in sight, nothing moves
  useEffect(() => void title.current!.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' }), []);
  useEffect(() => {
    let gone = false;
    void api.line(one.id).then((l) => !gone && setLine(l), () => undefined);
    return () => void (gone = true);
  }, [one.id]);
  const play = (): void =>
    void work(async () => {
      await api.write({ text: one.image.formula, step: true });
      go({ screen: 'playground' });
    });
  const from = one.name || null;
  const came = { hand: t.pond.byHand(from), popular: t.pond.popular(from, one.images, one.evolutions), interesting: t.pond.interesting(from), island: t.pond.island(one.sort, one.images, one.evolutions) }[one.why];
  const here = split(one.hosts.length, animals.length);
  return (
    <>
      <h2 ref={title}>{name}</h2>
      <p className="fine kind">{t.pond.aKind(one.sort)}</p>
      <p>
        {came} {t.pond.lives(one.living, animals.length, here.images + here.animals)}
      </p>
      {!putting && (one.rule === null ? <Formula text={one.formula} /> : <><Said one={one} /><Worded thought={one.rule} seats={one.sort === 'shape' ? t.menagerie.seats : {}} /></>)}
      {putting === 'image' ? (
        <PutInImage one={one} name={name} onBack={() => setPutting(null)} />
      ) : putting === 'animal' ? (
        <PutInAnimal one={one} guest={guest!} name={name} home={home!} setHome={setHome} kinds={kinds} onBack={() => setPutting(null)} />
      ) : (
        <>
          {line.length > 1 && (
            <div className="line" role="img" aria-label={t.pond.line}>
              {line.map((l) => (
                <span key={l.formula} className="organism" style={{ borderRadius: outline(membrane(l.formula), 0.8) }}>
                  <Picture later tree={l.tree} width={86} height={66} photos={NONE} />
                </span>
              ))}
            </div>
          )}
          {one.sort === 'pattern' && (one.line ? <Line one={one} line={one.line} /> : <p className="fine">{t.pond.even}</p>)}
          <div className="ins">
            <button className="go" onClick={() => setPutting('image')}>
              {t.pond.put}
            </button>
            {home && guest && (
              <button className="go" onClick={() => setPutting('animal')}>
                {t.pond.putAnimal}
              </button>
            )}
          </div>
          <div className="acts">
            <button className="quiet" disabled={busy} onClick={play}>
              {t.genes.open}
            </button>
            <SureButton label={t.pond.takeOut} sure={t.pond.takeOutSure} onSure={onTakeOut} />
          </div>
          <Trouble with={trouble} />
        </>
      )}
    </>
  );
}

/** One of the person's images takes it in. It is seen first, and is another image, so nothing is lost. */
function PutInImage({ one, name, onBack }: { one: Known; name: string; onBack: () => void }) {
  const t = useWords();
  const [ref, { width }] = useSize<HTMLDivElement>();
  const { busy, trouble, work } = useWork();
  const [mine] = useGathered(async () => (await api.kept()).filter((k) => !photoOf(k)), work);
  const [into, setInto] = useState<Kept | null>(null);
  const [seen, setSeen] = useState<(Living & { seed: number }) | null>(null);
  const settle = (k: Kept): void =>
    void work(async () => {
      if (k !== into) setSeen(null);
      setInto(k);
      setSeen(await api.settle(one.id, k.id));
    });
  const keep = (): void => void work(async () => go({ screen: 'keep', image: (await api.settled(one.id, into!.id, seen!.seed)).image }));
  let says: ReactNode = null;
  if (mine) says = !mine.length ? t.pond.nothingKept : into ? t.pond.itself(into.name || t.untitled) : t.pond.whichImage;
  return (
    <div className="putting" ref={ref}>
      <div className="mine" role="group" aria-label={t.keptOnes}>
        {mine?.map((k) => (
          <button key={k.id} aria-pressed={k === into} disabled={busy} onClick={() => settle(k)}>
            <span className="organism" style={{ borderRadius: outline(membrane(k.id), 0.8) }}>
              <Picture later tree={k.tree} width={108} height={81} photos={photosOf(k.photos, [k])} />
            </span>
            {k.name || t.untitled}
          </button>
        ))}
      </div>
      {into && seen && width > 0 && (
        <div className="organism" role="img" aria-label={t.pond.with(into.name || t.untitled, name)} style={{ borderRadius: outline(membrane(into.id), 0.6) }}>
          <Picture tree={seen.tree} width={width} height={width * 0.75} photos={photosOf(into.photos, [seen])} />
        </div>
      )}
      {says && <p className="fine">{says}</p>}
      <Trouble with={trouble} />
      <div className="acts">
        {into && seen && (
          <>
            <button className="go" disabled={busy} onClick={keep}>
              {t.pond.keepThis}
            </button>
            <button className="quiet" disabled={busy} onClick={() => settle(into)}>
              {t.pond.elsewhere}
            </button>
          </>
        )}
        <button className="quiet" onClick={onBack}>
          {t.pond.notNow}
        </button>
      </div>
    </div>
  );
}

/** An animal, or what it wears until its portrait is taken. */
export const Face = ({ of, face }: { of: Kind; face: string | undefined }) => (face ? <img src={face} alt="" /> : <Picture later tree={of.skin.tree} width={180} height={180} photos={of.skin.urls} />);

type Tried = { made: Kind; share: number | null; crest: boolean };
/** One of the person's animals takes it in. It is seen first, and is another animal, a child of the one it was. */
function PutInAnimal({ one, guest, name, home, setHome, kinds, onBack }: { one: Known; guest: Guest; name: string; home: Home; setHome: (h: Home) => void; kinds: Kind[]; onBack: () => void }) {
  const t = useWords();
  const { busy, trouble, work } = useWork();
  const [into, setInto] = useState<Kind | null>(null);
  const [tried, setTried] = useState<Tried | null>(null);
  const could = useMemo(() => kinds.filter((k) => hosting(whole(k, home.wardrobe), guest)).reverse(), [kinds, home, guest]);
  const faces = useFaces(useMemo(() => [...(tried && guest.sort !== 'behaviour' ? [tried.made] : []), ...could], [tried, could, guest]), home).of;
  const choose = (k: Kind): void =>
    void work(async () => {
      setInto(k);
      setTried(null);
      const was = whole(k, home.wardrobe);
      const creature = hosting(was, guest)!;
      const made: Kind = { ...k, key: `${k.key} ${one.id}`, genes: genesOf(creature), beast: undefined, founder: undefined };
      const [before, after] = guest.sort === 'behaviour' ? [] : await Promise.all([was, creature].map((c) => nursery().ask({ kind: 'flesh', creature: c }, true)));
      setTried({ made, crest: crested(was), share: before && after ? Math.round((100 * after.able) / Math.max(before.able, 1e-6)) : null });
    });
  const keep = (): void =>
    void work(async () => {
      const { made } = tried!;
      const parent = await remember(into!, {}); // so that what descends from it is never lost
      const creature = whole(made, home.wardrobe);
      const genes = guest.sort === 'behaviour' ? made.genes : genesOf((await nursery().ask({ kind: 'lesson', creature, seed: 1 }, true)).creature);
      const [called] = await callIt({ genes, skin: made.skin, seed: 0 }, home.beasts, t);
      const child = await api.bear({ genes, name: called!, skin: dressOf(made.skin), parents: [parent.id], kept: true });
      setHome({ ...home, beasts: [...home.beasts.filter((b) => b.id !== parent.id), parent, child] });
      go(menagerie(keyOf(child)));
    });
  const seen = (k: Kind, says: string, label: string): ReactNode => (
    <figure>
      <span className="organism face" role="img" aria-label={label} style={{ borderRadius: outline(membrane(k.key), 0.6) }}>
        <Face of={k} face={faces[k.key]} />
      </span>
      <figcaption>{says}</figcaption>
    </figure>
  );
  return (
    <div className="putting">
      <div className="mine" data-one={!!into || undefined} role="group" aria-label={t.menagerie.creatures}>
        {could.map((k) => (
          <button key={k.key} aria-pressed={k === into} disabled={busy} onClick={() => choose(k)}>
            <span className="organism face" style={{ borderRadius: outline(membrane(k.key), 0.8) }}>
              <Face of={k} face={faces[k.key]} />
            </span>
            {k.name}
          </button>
        ))}
      </div>
      {into && tried ? (
        <>
          {guest.sort !== 'behaviour' && (
            <div className="pair">
              {seen(into, t.pond.asIs, into.name)}
              {seen(tried.made, t.pond.withIt, t.pond.with(into.name, name))}
            </div>
          )}
          {one.rule === null ? <p>{t.pond.follows[tried.crest ? 'crest' : 'back']}</p> : <Does rule={one.rule} urge={one.urge} shaped={t.pond.epithets.shaped} />}
          <p className="fine">
            {tried.share === null ? t.pond.looksSame : t.pond.walks(tried.share)} {t.pond.unchanged(into.name)}
          </p>
        </>
      ) : (
        <p className="fine" role="status">{into ? t.pond.growing : could.length ? t.pond.whichAnimal : t.pond.nobody}</p>
      )}
      <Trouble with={trouble} />
      <div className="acts">
        {into && tried && (
          <button className="go" disabled={busy} onClick={keep}>
            {t.pond.keepThis}
          </button>
        )}
        <button className="quiet" onClick={onBack}>
          {t.pond.notNow}
        </button>
      </div>
    </div>
  );
}
