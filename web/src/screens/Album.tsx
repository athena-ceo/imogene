// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The album: the portraits someone took, each to be opened, taken away or removed.
import { useEffect, useRef } from 'react';
import { type Snapshot, Refusal, api, portraitUrl } from '../api';
import { useMine } from '../journey/mine';
import { Link, SureButton, Trouble, Waiting, useGathered, useMe, useWork } from '../pieces';
import { album, go, menagerie } from '../place';
import { SharePicture, canShare, downloads, sharing } from '../sharing';
import { useWords } from '../words';
import { Outside } from './Garden';

/** It needs an account, as the garden does. */
export function Album({ open }: { open: string | null }) {
  const { me } = useMe();
  if (!me) return <main />;
  return me.email ? <Portraits open={open} /> : <Outside />;
}

function Portraits({ open }: { open: string | null }) {
  const t = useWords();
  const say = t.portrait;
  const { again } = useMine();
  const { busy, trouble, work } = useWork();
  const [all, setAll] = useGathered(api.album, work);
  const opened = all?.find((s) => s.id === open);
  const remove = ({ id }: Snapshot): void =>
    void work(async () => {
      await api.takeDown(id);
      go(album(), true);
      setAll((list) => list && list.filter((s) => s.id !== id));
      again();
    });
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
      {opened && <Opened key={opened.id} portrait={opened} busy={busy} onRemove={() => remove(opened)} />}
    </main>
  );
}

function Opened({ portrait: { id, name }, busy, onRemove }: { portrait: Snapshot; busy: boolean; onRemove: () => void }) {
  const t = useWords();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current!.showModal(), []);
  const url = portraitUrl(id);
  const get = async (): Promise<Blob> => {
    const answer = await fetch(url);
    if (!answer.ok) throw new Refusal('unreachable');
    return answer.blob();
  };
  return (
    <dialog className="opened" ref={dialog} aria-label={name} onClose={() => go(album(), true)}>
      <img src={url} alt={name} />
      <div>
        {downloads() && (
          <a className="quiet" href={url} download={`${name}.jpg`}>
            {t.download}
          </a>
        )}
        {canShare() && <SharePicture className="quiet" what={id} make={get} name={name} label={sharing(t)} />}
        <SureButton label={t.remove} sure={t.portrait.removeSure} disabled={busy} onSure={onRemove} />
        <button className="quiet" onClick={() => dialog.current!.close()}>
          {t.portrait.shut}
        </button>
      </div>
    </dialog>
  );
}
