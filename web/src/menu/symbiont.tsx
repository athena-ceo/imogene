// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The menu of a symbiont of the warm pond: the image or the animal that takes it in, what grows from it, and what it is made of.
import { useEffect, useMemo, useState } from 'react';
import { type Living, api } from '../api';
import type { Home, Kind } from '../creatures/home';
import { Formula } from '../Explained';
import { Picture, Waiting, useWork } from '../pieces';
import { go } from '../place';
import { Worded } from '../Reading';
import { beginWith, firstOf } from '../screens/Start';
import { PutInAnimal, PutInImage } from '../screens/Symbiont';
import { type Known, guestOf } from '../symbionts';
import { useWords } from '../words';
import { type Doings, Menu, Sure, Tray, useOpen } from './Menu';
import { THUMB } from './Wear';

const NONE: string[] = [];
type Props = { one: Known; name: string; home: Home | null; setHome: (h: Home) => void; kinds: Kind[]; onTakeOut: () => void; onShut: () => void };

export function SymbiontMenu({ one, name, home, setHome, kinds, onTakeOut, onShut }: Props) {
  const t = useWords();
  const { busy, trouble, work } = useWork();
  const [open, onOpen] = useOpen(one.id);
  const [line, setLine] = useState<Living[]>([]);
  const guest = useMemo(() => guestOf(one), [one]);
  useEffect(() => {
    let gone = false;
    void api.line(one.id).then((l) => !gone && setLine(l), () => undefined);
    return () => void (gone = true);
  }, [one.id]);
  const back = (): void => onOpen(null);
  const before = line.map((l, n) => ({ ...l, id: `${n} ${l.formula}`, name: '', says: t.pond.line }));
  const does: Doings<'symbiont'> = {
    look: { closer: { on: true } },
    breed: { grow: { does: () => void work(async () => beginWith(await firstOf({ origin: 'formula', formula: one.image.formula }, [null, null]))) } },
    change: { edit: { does: () => void work(async () => (await api.write({ text: one.image.formula, step: true }), go({ screen: 'playground' }))) } },
    place: {
      image: { shows: () => <PutInImage one={one} name={name} onBack={back} /> },
      animal: home && guest ? { shows: () => <PutInAnimal {...{ one, guest, name, home, setHome, kinds }} onBack={back} /> } : { says: guest ? t.pond.nobody : t.pond.even },
    },
    family: {
      line:
        line.length > 1
          ? {
              shows: () => (
                <>
                  <p>{t.pond.line}</p>
                  <Tray label={t.pond.line} all={before} picture={(l) => <Picture later tree={l.tree} {...THUMB} photos={NONE} />} />
                </>
              ),
            }
          : { says: t.menu.first },
    },
    inside: { formula: { shows: () => (one.rule === null ? <Formula text={one.formula} /> : <Worded thought={one.rule} seats={one.sort === 'shape' ? t.menagerie.seats : {}} />) } },
    keep: { keep: { shows: () => <Sure busy={busy} onSure={onTakeOut}>{t.menu.symbiontLeft}</Sure> } },
  };
  return (
    <div className="foot-menu">
      <Menu sort="symbiont" id={one.id} name={name} picture={<Picture tree={one.image.tree} width={52} height={52} photos={NONE} />} about={t.pond.aKind(one.sort)} kept {...{ does, open, onOpen, busy, trouble, onShut }} />
      <Waiting when={busy} />
    </div>
  );
}
