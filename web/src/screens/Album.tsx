// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The album: the portraits someone took, each to be opened, taken away or removed.
import { useEffect, useRef } from 'react';
import { type Snapshot, api, portraitUrl } from '../api';
import { useMine } from '../journey/mine';
import { PortraitMenu } from '../menu/portrait';
import { Link, Trouble, Waiting, useGathered, useMe, useWork } from '../pieces';
import { album, go, menagerie } from '../place';
import { useWords } from '../words';
import { Outside } from './Garden';

/** It needs an account, as the garden does. */
export function Album({ open }: { open: string | null }) {
  const { me } = useMe();
  if (!me) return <main />;
  return me.email ? <Portraits open={open} /> : <Outside why="creatures" />;
}

function Portraits({ open }: { open: string | null }) {
  const t = useWords();
  const say = t.portrait;
  const { again } = useMine();
  const { trouble, work } = useWork();
  const [all, setAll] = useGathered(api.album, work);
  const opened = all?.find((s) => s.id === open);
  const remove = async ({ id }: Snapshot): Promise<void> => {
    await api.takeDown(id);
    go(album(), true);
    setAll((list) => list && list.filter((s) => s.id !== id));
    again();
  };
  return (
    <main className="album">
      <h2>{say.album}</h2>
      <Trouble with={trouble} />
      {all && !all.length && (
        <div className="empty">
          <p>{say.none}</p>
          <Link className="go" to={menagerie()}>
            {say.choose}
          </Link>
        </div>
      )}
      <div className="hung">
        {all?.map(({ id, name, width, height }) => (
          <Link key={id} to={album(id)} aria-label={name}>
            <img src={portraitUrl(id)} alt="" width={width} height={height} loading="lazy" />
          </Link>
        ))}
      </div>
      <Waiting when={!all && !trouble} />
      {opened && <Opened key={opened.id} portrait={opened} onRemove={() => remove(opened)} />}
    </main>
  );
}

function Opened({ portrait, onRemove }: { portrait: Snapshot; onRemove: () => Promise<void> }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current!.showModal(), []);
  return (
    <dialog className="opened" ref={dialog} aria-label={portrait.name} onClose={() => go(album(), true)}>
      <img src={portraitUrl(portrait.id)} alt={portrait.name} />
      <PortraitMenu portrait={portrait} onRemove={onRemove} onShut={() => dialog.current!.close()} />
    </dialog>
  );
}
