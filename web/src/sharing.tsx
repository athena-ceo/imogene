// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Handing an image to the device's own sheet, which has the photo gallery, messages and whatever else is installed.
import { useEffect, useRef, useState } from 'react';
import type { Tree } from './drawing/plan';
import { did } from './history';
import { useWork } from './pieces';
import { file } from './studio';
import { type Words, useWords } from './words';

const TYPE = 'image/jpeg'; // what every application takes

/** Whether this browser can hand files over at all. */
export const canShare = (): boolean => !!navigator.canShare?.({ files: [new File(['.'], 'a.jpg', { type: TYPE })] });

/** On an iPhone or an iPad, a download goes to a folder, and only the sheet saves to the photos. An iPad says it is a Mac. */
const onIphone = (): boolean => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1);

/** What the button says: a phone's sheet also saves to its photos. */
export const sharing = (t: Words): string => (matchMedia('(pointer: coarse)').matches ? t.saveOrShare : t.share);
/** Whether a download is offered besides. */
export const downloads = (): boolean => !(canShare() && onIphone());

const UNSIGNED = 'imogene.unsigned';

/** Whether what is shared from this device carries our address, as its language is remembered: on until turned off. */
export const signs = (): boolean => localStorage.getItem(UNSIGNED) === null;
export const rememberSigns = (on: boolean): void => (on ? localStorage.removeItem(UNSIGNED) : localStorage.setItem(UNSIGNED, 'yes'));

type Said = { name: string; label: string; className?: string };

/** An image, drawn at a size. */
export function ShareButton({ tree, photos, size: [w, h], ...said }: Said & { tree: Tree; photos: string[]; size: [number, number] }) {
  const signed = !photos.length && signs(); // never on what is made from someone's photo
  return <SharePicture what={JSON.stringify([tree, photos, w, h, signed])} make={() => file(tree, w, h, photos, TYPE, signed)} {...said} />;
}

/** Any picture: `what` tells one from another, and `make` gives it as a file. */
export function SharePicture({ what, make, name, label, className }: Said & { what: string; make: () => Promise<Blob> }) {
  const t = useWords();
  const { busy, trouble, work } = useWork();
  const [ready, setReady] = useState(''); // made, but too late: the browser wants to be asked again
  const made = useRef<{ what: string; image: Promise<Blob>; done?: Blob }>(null);

  const get = (): NonNullable<typeof made.current> => {
    if (made.current?.what === what) return made.current;
    const mine: NonNullable<typeof made.current> = { what, image: make() };
    mine.image.then(
      (image) => void (mine.done = image),
      () => made.current === mine && (made.current = null),
    );
    return (made.current = mine);
  };
  // made before it is asked for, so that the sheet opens at once
  useEffect(() => {
    const soon = setTimeout(get, 600);
    return () => clearTimeout(soon);
    // eslint-disable-next-line
  }, [what]);

  const share = (): void =>
    void work(async () => {
      const mine = get();
      // nothing may wait before the sheet when the image is there: the browser opens it only just after a touch
      const image = mine.done ?? (await mine.image);
      try {
        await navigator.share({ files: [new File([image], `${name || 'Imogene'}.jpg`, { type: TYPE })] });
        setReady('');
        did('shared');
      } catch (e) {
        const why = e instanceof DOMException ? e.name : '';
        if (why === 'NotAllowedError') return setReady(what);
        if (why !== 'AbortError' && why !== 'InvalidStateError') throw e; // closed again, or open already
      }
    });

  const says = busy && !made.current?.done ? t.working : trouble ? t.errors[trouble.code] : ready === what ? t.shareReady : label;
  return (
    <button type="button" className={className} disabled={busy} onClick={share}>
      {says}
    </button>
  );
}
