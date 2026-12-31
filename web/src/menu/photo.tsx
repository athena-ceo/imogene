// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The menu of a photo: on the shelf, or worn as it is by the island.
import { type ReactNode, useState } from 'react';
import { api, photoUrl } from '../api';
import { Waiting, useWork } from '../pieces';
import { go, island, menagerie } from '../place';
import { beginWith, firstOf } from '../screens/Start';
import { useWords } from '../words';
import { type Doings, Large, Menu, type MenuProps, Sure, type Way, useOpen } from './Menu';

export type PhotoHere = Partial<Pick<MenuProps<'photo'>, 'also' | 'onShut' | 'onCover' | 'about'>> & { id: string; name: string; at?: string; first?: { act: 'place'; way: 'island' }; island?: Way; onLeft: () => void };

/** `at` is what the menu stands for, where that can wear another photo while the menu is open. */
export function PhotoMenu({ id, name, at, first, about, island: there, onLeft, ...rest }: PhotoHere): ReactNode {
  const t = useWords();
  const [open, onOpen] = useOpen(at ?? id, first);
  const [large, setLarge] = useState(false);
  const { busy, trouble, work } = useWork();
  /** To be worn, a photo is among what is kept. */
  const kept = (then: (image: string) => void): Way => ({ does: () => void work(async () => then((await api.keepPhoto(id)).id)) });
  const does: Doings<'photo'> = {
    look: { large: { does: () => setLarge(true) } },
    breed: { filters: { does: () => void work(async () => beginWith(await firstOf({ origin: 'photo', photos: [id] }, [id, null]))) } },
    place: { creature: kept((wear) => go({ ...menagerie(), wear })), island: there ?? kept((image) => go(island({ image }))) },
    keep: { keep: { shows: () => <Sure busy={busy} onSure={() => void work(async () => (await api.removePhoto(id), onLeft()))} /> } },
  };
  return (
    <>
      <Menu sort="photo" id={id} name={name} picture={<img src={photoUrl(id)} alt="" />} about={about ?? t.menu.is.photo} kept {...{ does, open, onOpen, busy, trouble, ...rest }} />
      {large && <Large src={photoUrl(id)} name={name} onShut={() => setLarge(false)} />}
      <Waiting when={busy} />
    </>
  );
}
