// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The menu of a creature, wherever it is touched: in the menagerie, among its young, in its family tree or alive on the island. What
// needs the menagerie to have the creature keeps it there first.
import { type Dispatch, Fragment, type ReactNode, type SetStateAction, useMemo, useState } from 'react';
import { type Beast, type Refusal, api } from '../api';
import { pictureOf, useFaces } from '../creatures/faces';
import { sitters } from '../creatures/family';
import { AFTER } from '../creatures/founders';
import { type Cloth, cloth } from '../creatures/garden';
import { written } from '../creatures/genes';
import { behaviours, sizes, travels } from '../creatures/guests';
import { type Home, type Kind, beastsAgain, callIt, called, dressOf, elementOf, everyone, isPending, keyOf, relatives, remember, whole } from '../creatures/home';
import { short } from '../creatures/spoken';
import { SKINS } from '../creatures/wardrobe';
import { type Ruling, grows, rulings } from '../growing';
import { Picture, Waiting, useMe, useWork } from '../pieces';
import { descent, go, life, menagerie, portrait, walking } from '../place';
import { PutInPond } from '../PutInPond';
import { Told, Worded } from '../Reading';
import { Speak } from '../screens/Described';
import { type Share, handedOut } from '../symbionts';
import { rule as told } from '../telling';
import { rounded } from '../thought';
import { useLeft } from '../trail';
import { useWords } from '../words';
import { anySeed } from '../world/land';
import { type Doings, Menu, type MenuProps, Said, Tray, type Way, useOpen } from './Menu';
import { THUMB, Wardrobe } from './Wear';

type Known = Partial<Pick<Beast, 'name' | 'skin' | 'kept'>>;
/** What a screen adds to the menu of a creature, or does better by itself. None of it changes what is offered. */
export type CreatureHere = Partial<Pick<MenuProps<'creature'>, 'onShut' | 'onCover' | 'about' | 'folded'>> & {
  look?: Way;
  tree?: Way;
  mind?: Way;
  /** More ways to its family, beside the young that are kept. */
  born?: ReactNode;
  /** Has the server know of it, where that takes more than its genes. */
  know?: (more: Known) => Promise<Beast>;
  /** Holds its name and its skin while nothing else is known of it. */
  hold?: (kind: Kind, more: { name?: string; skin?: Cloth }) => void;
  /** Others beside it that it can be crossed with. */
  around?: Kind[];
  /** A world is on the screen, which needs the graphics card. */
  waits?: boolean;
  children?: ReactNode;
};

export type CreatureMenu = { menu: ReactNode; /** Another one is awaited, to cross this one with. */ crossing: ((mate: Kind) => void) | null; /** Breeds from several, whether the menu of one is open or not. */ breed: (kinds: readonly Kind[]) => void; busy: boolean; /** What went wrong, which its menu says where there is one. */ trouble: Refusal | null; /** Has one wear something, whether its menu is open or not. */ wear: (kind: Kind, skin: Cloth) => void };

const SIDE = 52; // pixels

export function useCreature(kind: Kind | null, home: Home | null, setHome: Dispatch<SetStateAction<Home | null>>, here: CreatureHere = {}): CreatureMenu {
  const t = useWords();
  const say = t.menu;
  const { me } = useMe();
  const [open, setOpen] = useOpen(kind?.key ?? null);
  const [left, setLeft] = useState<string | null>(null); // the one that was let go last
  const [share] = useLeft<Share>('young from the pond', 'few');
  const { busy, trouble, work } = useWork();
  const [firsts, setFirsts] = useState<Record<string, Cloth>>({}); // what each wore when it was first seen here

  const put = (b: Beast): Beast => {
    setHome((h) => h && { ...h, beasts: h.beasts.some((x) => x.id === b.id) ? h.beasts.map((x) => (x.id === b.id ? b : x)) : [...h.beasts, b] });
    return b;
  };
  const knowOf = async (k: Kind, more: Known): Promise<Beast> => put(await (k.beast || !here.know ? remember(k, more, !isPending(k)) : here.know(more)));
  const dress = async (k: Kind, skin: Cloth): Promise<void> => {
    setFirsts((f) => ({ [k.key]: k.first, ...f }));
    if (isPending(k) && here.hold) here.hold(k, { skin });
    else await knowOf(k, { skin: dressOf(skin) });
  };
  const wear = (k: Kind, skin: Cloth): void => void work(() => dress(k, skin));
  const breed = (kinds: readonly Kind[]): void =>
    void work(async () => {
      const of: string[] = [];
      for (const k of kinds) of.push(keyOf(k.beast ?? (k === kind ? await knowOf(k, {}) : put(await remember(k, {}, !isPending(k)))))); // so that what descends from them is never lost
      const seed = anySeed();
      go(menagerie(null, { of, seed, takes: handedOut(await api.pond(), share, seed) }));
    });
  if (!kind || !home) return { menu: null, crossing: null, breed, busy, trouble, wear };
  const { beast } = kind;
  const pending = isPending(kind); // nobody but this page knows of it
  const kept = beast ? beast.kept : !pending;
  const its = beast ? keyOf(beast) : kind.key; // among its brood it goes by another key
  const know = (more: Known): Promise<Beast> => knowOf(kind, more);
  const save = (more: Known): void => void work(() => know(more));
  /** What asks for one that the menagerie knows, even if it was let go since. */
  const knows = (then: (key: string) => unknown): Way => ({ does: () => void work(async () => then(pending ? keyOf(await know({ kept: true })) : its)) });
  /** What only one that is kept can do. */
  const needs = (then: (key: string) => unknown): Way => ({ does: () => void work(async () => then(keyOf(beast?.kept ? beast : await know({ kept: true })))) });
  const cross = (mate: Kind): void => (setOpen(null), breed([kind, mate]));
  const describe = (said: string): void =>
    void work(async () => {
      const { id: from } = beast ?? (await know({}));
      const { id } = await api.describe(said, { id: from, genes: short(kind.genes), skin: kind.skin.formula });
      go(menagerie(null, { words: id }));
    });
  const letGo = (): void =>
    void work(async () => {
      await know({ kept: false });
      const now = await beastsAgain(home); // some let go before are forgotten
      setOpen(null);
      setLeft(kind.key);
      setHome(now);
    });
  const keep = (): void => (setLeft(null), setOpen(null), save({ kept: true }));

  const wearPhoto = async (id: string): Promise<void> => {
    let skin = home.wardrobe.all.find((c) => c.photo === id);
    if (!skin) {
      const image = await api.keepPhoto(id);
      const found = (skin = await cloth(image.id, image));
      setHome((h) => h && { ...h, wardrobe: { all: h.wardrobe.all.toSpliced(h.wardrobe.offered, 0, found), offered: h.wardrobe.offered + 1 } });
    }
    await dress(kind, skin);
  };
  const onAdd = (file: File): void =>
    void work(async () => {
      const photo = await api.addPhoto(file);
      setHome((h) => h && { ...h, photos: [photo, ...h.photos] });
      await wearPhoto(photo.id);
    });
  const { all: skins, offered } = home.wardrobe;
  const named = (some: Cloth[]): Cloth[] => some.map((c) => ({ ...c, name: called(c, t) }));
  const first = firsts[kind.key] ?? kind.first;
  const own = !kind.skin.name && !kind.skin.photo && skins.findIndex((c) => c.id === kind.skin.id) >= offered; // written for it, or no longer in the garden
  const wardrobe = (): ReactNode => (
    <>
      <p>{own ? t.menagerie.ownSkin : t.menagerie.wears(called(kind.skin, t))}</p>
      <Wardrobe on={kind.skin.id} photo={kind.skin.photo} yours={named(skins.slice(SKINS.length, offered).filter((c) => !c.photo))} imogenes={named(skins.slice(0, SKINS.length))} photos={{ photos: home.photos, onPhoto: (id) => void work(() => wearPhoto(id)), onAdd }} busy={busy} onWear={({ id }) => wear(kind, skins.find((c) => c.id === id)!)}>
        {first.id !== kind.skin.id && (
          <button type="button" className="quiet" disabled={busy} onClick={() => wear(kind, first)}>
            {t.menagerie.first}
          </button>
        )}
      </Wardrobe>
    </>
  );

  const family = relatives(its, home, t);
  const young = everyone(home, t).filter((k) => beast && k.beast?.parents.includes(beast.id));
  const { hold, look, tree, mind, born, around = [], waits, onShut, onCover, folded, about, children } = here;
  const faces = (all: Kind[], label: string, onPick: (k: Kind) => void): ReactNode => <Faces {...{ all, home, waits, label, busy, onPick }} />;
  const element = elementOf(kind);
  const others = [...around, ...everyone(home, t).filter((k) => !around.some((a) => a.key === k.key))].filter((k) => k.key !== kind.key && k.key !== its && elementOf(k) === element);
  const together: Way = knows((key) => go(portrait(key)));
  const does: Doings<'creature'> = {
    look: { follow: look ?? knows((key) => go(walking(menagerie(key)))) },
    breed: {
      young: { does: () => breed([kind]) },
      cross: { shows: () => <><p>{say.crossCreature}</p>{faces(others, say.ways.creature.breed.cross, cross)}</> },
    },
    change: {
      say: me?.words ? element !== 'land' ? { says: say.landWords } : { shows: () => <Speak title={t.menagerie.whatChanges(kind.name)} example={t.menagerie.forChange} about={t.menagerie.sixRelatives} busy={busy} onSay={describe} onShut={() => setOpen(null)} /> } : null,
      skin: { shows: wardrobe },
    },
    place: { ashore: element !== 'land' ? { says: say.elsewhere[element] } : needs((key) => go(life(key))), pond: { shows: () => <Parts of={kind} home={home} /> } },
    family: {
      tree: tree ?? (pending || family.length > 1 ? knows((key) => go(descent(key))) : { says: say.unrelated }),
      born: young.length || born ? { shows: () => <>{young.length > 0 && faces(young, say.ways.creature.family.born, (k) => go(menagerie(k.key)))}{born}</> } : { says: say.noYoung },
    },
    inside: { genes: { shows: () => <Genes of={kind} home={home} own={own} /> }, mind: mind ?? (behaviours(kind.genes.mind).length ? { shows: () => <Behaviours of={kind} /> } : { says: say.noMind }) },
    share: { portrait: knows((key) => go(portrait(key, key))), together: (pending ? kind.parents.length || here.know : sitters(its, family)) ? together : { says: say.aloneYet } },
    keep: { keep: { does: kept ? letGo : keep } },
  };
  const wasLeft = left === kind.key && !kept;
  const menu = (
    <>
      <Menu
        sort="creature"
        calls={{ look: say.see[element] }}
        id={kind.key}
        name={kind.name}
        picture={<Face of={kind} side={SIDE} />}
        about={about ?? say.kept(say.is.creature, kept)}
        kept={kept}
        does={does}
        open={open}
        onOpen={setOpen}
        onName={(name) => name && (pending && hold ? hold(kind, { name }) : save({ name }))}
        propose={() => callIt({ ...kind, seed: 0 }, home.beasts, t)}
        {...{ busy, trouble, onShut, onCover, folded }}
      >
        {wasLeft || children || kind.line || kind.took ? (
          <>
            {wasLeft && <Said onUndo={keep}>{say.animalLeft(kind.name)}</Said>}
            {kind.line && <p>{kind.line}</p>}
            {kind.took && <p>{t.menagerie.tookIn(kind.took)}</p>}
            {children}
          </>
        ) : null}
      </Menu>
      <Waiting when={busy} />
    </>
  );
  return { menu, crossing: open?.act === 'breed' && open.way === 'cross' ? cross : null, breed, busy, trouble, wear };
}

/** Its portrait if one was taken, or else its skin. */
export const Face = ({ of, side }: { of: Kind; side: number }) => (pictureOf(of) ? <img src={pictureOf(of)} alt="" /> : <Picture tree={of.skin.tree} width={side} height={side} photos={of.skin.urls} />);

type FacesOf = { all: Kind[]; home: Home; waits?: boolean; label: string; busy?: boolean; onPick: (k: Kind) => void };
/** Several creatures to choose from. */
export function Faces({ all, home, waits, label, busy, onPick }: FacesOf) {
  useFaces(all, home, { waits });
  return <Tray label={label} all={all.map((k) => ({ ...k, id: k.key }))} busy={busy} picture={(k) => (pictureOf(k) ? <img src={pictureOf(k)} alt="" /> : <Picture later tree={k.skin.tree} {...THUMB} photos={k.skin.urls} />)} onPick={(one) => onPick(all.find((k) => k.key === one.key)!)} />;
}

/** What it is made of: its body plan, the rules by which it grows, and all of its genes. */
function Genes({ of: kind, home: { wardrobe }, own }: { of: Kind; home: Home; own: boolean }) {
  const t = useWords();
  const say = t.menagerie;
  const after = kind.founder && AFTER[kind.founder];
  const creature = useMemo(() => whole(kind, wardrobe), [kind, wardrobe]);
  const rules = rulings(creature);
  return (
    <div className="genes-of">
      <h4>{say.plans[kind.genes.plan][0]}</h4>
      <p>
        {say.plans[kind.genes.plan][1]} {say.planKept}{' '}
        {after && (
          <a href={after.link} target="_blank" rel="noopener">
            {say.after(after.name)}
          </a>
        )}
      </p>
      {rules.length > 0 && (
        <details>
          <summary>{say.grows}</summary>
          {rules.map((r, k) => (
            <BodyRule key={`${kind.key} ${k}`} ruling={r} />
          ))}
        </details>
      )}
      <details>
        <summary>{t.menu.allGenes}</summary>
        <pre className="formula">{written(creature, own ? kind.skin.formula : `“${called(kind.skin, t)}”`)}</pre>
      </details>
    </div>
  );
}

/** One rule of a body: what it decides, in plain words, and its formula. */
function BodyRule({ ruling, children }: { ruling: Ruling; children?: ReactNode }) {
  const { seats, growing } = useWords().menagerie;
  const rule = useMemo(() => rounded(ruling.rule), [ruling]);
  return (
    <div className="body-rule">
      <h4>{growing.title[ruling.what](ruling.whose)}</h4>
      <p>{grows({ ...ruling, rule }, growing)}</p>
      <Worded thought={rule} seats={seats} />
      {children}
    </div>
  );
}

/** What it was born to do that the first creatures don't. */
function Behaviours({ of: kind, children }: { of: Kind; children?: (rule: ReturnType<typeof behaviours>[number]) => ReactNode }) {
  const { urges, telling } = useWords().life.mind;
  return (
    <div className="genes-of">
      {behaviours(kind.genes.mind).map((one) => (
        <div className="body-rule" key={`${kind.key} ${one.urge}`}>
          <h4>{urges[one.urge]}</h4>
          {told(one.urge, rounded(one.rule), null, telling).map((s, k) => (
            <p key={k}>
              <Told said={s} />
            </p>
          ))}
          <Worded thought={one.rule} />
          {children?.(one)}
        </div>
      ))}
    </div>
  );
}

/** Its rules that can live in the pond, each with the way in. */
function Parts({ of: kind, home: { wardrobe } }: { of: Kind; home: Home }) {
  const t = useWords();
  const rules = rulings(whole(kind, wardrobe)).filter((r) => sizes(r.what) && travels(rounded(r.rule)));
  const its = kind.beast?.id ?? null;
  if (!rules.length && !behaviours(kind.genes.mind).length) return <p role="status">{t.menu.noParts}</p>;
  return (
    <>
      <div className="genes-of">
        {rules.map((r, k) => (
          <Fragment key={`${kind.key} ${k}`}>
            <BodyRule ruling={r}>
              <PutInPond rule={rounded(r.rule)} urge="" creature={its} />
            </BodyRule>
          </Fragment>
        ))}
      </div>
      <Behaviours of={kind}>{({ urge, rule }) => <PutInPond rule={rounded(rule)} urge={urge} creature={its} />}</Behaviours>
    </>
  );
}
