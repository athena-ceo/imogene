// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The menu of a portrait of the album.
import { type Snapshot, Refusal, api, portraitUrl } from '../api';
import { keyOf } from '../creatures/home';
import { did } from '../history';
import { useWork } from '../pieces';
import { go, menagerie } from '../place';
import { SharePicture, canShare, downloads, sharing } from '../sharing';
import { useWords } from '../words';
import { save } from './Formats';
import { type Doings, Menu, Sure, useOpen } from './Menu';

export function PortraitMenu({ portrait: { id, name, sitter_id }, onRemove, onShut }: { portrait: Snapshot; onRemove: () => Promise<void>; onShut: () => void }) {
  const t = useWords();
  const { busy, trouble, work } = useWork();
  const [open, onOpen] = useOpen(id);
  const url = portraitUrl(id);
  const get = async (): Promise<Blob> => {
    const answer = await fetch(url);
    if (!answer.ok) throw new Refusal('unreachable');
    return answer.blob();
  };
  const visit = async (): Promise<void> => {
    const sitter = (await api.creatures()).creatures.find((b) => b.id === sitter_id);
    if (sitter) go(menagerie(keyOf(sitter)));
  };
  const does: Doings<'portrait'> = {
    look: { large: { on: true } },
    family: { sitter: sitter_id ? { does: () => void work(visit) } : { says: t.menu.unknown } },
    share: {
      share: canShare() ? { shows: () => <SharePicture className="go" what={id} make={get} name={name} label={sharing(t)} /> } : null,
      download: downloads() ? { does: () => void work(async () => (save(await get(), `${name}.jpg`), did('shared'))) } : null,
    },
    keep: { keep: { shows: () => <Sure busy={busy} onSure={() => void work(onRemove)} /> } },
  };
  return <Menu sort="portrait" id={id} name={name} picture={<img src={url} alt="" />} about={t.menu.is.portrait} kept {...{ does, open, onOpen, busy, trouble, onShut }} />;
}
