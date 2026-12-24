// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Handing an image to the device's own sheet, which has the photo gallery, messages and whatever else is installed.
import { useEffect, useRef, useState } from 'react';
import type { Tree } from './drawing/plan';
import { SureButton, useWork } from './pieces';
import { file } from './studio';
import { useWords } from './words';

const TYPE = 'image/jpeg'; // what every application takes

/** Whether this browser can hand files over at all. */
export const canShare = (): boolean => !!navigator.canShare?.({ files: [new File(['.'], 'a.jpg', { type: TYPE })] });

/** On an iPhone or an iPad, a download goes to a folder, and only the sheet saves to the photos. An iPad says it is a Mac. */
export const onIphone = (): boolean => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1);

const UNSIGNED = 'imogene.unsigned';

/** Whether what is shared from this device carries our address, as its language is remembered: on until turned off. */
export const signs = (): boolean => localStorage.getItem(UNSIGNED) === null;
export const rememberSigns = (on: boolean): void => (on ? localStorage.removeItem(UNSIGNED) : localStorage.setItem(UNSIGNED, 'yes'));

type Props = {
  tree: Tree;
  photos: string[];
  size: [number, number];
  name: string;
  label: string;
  className?: string;
  asks?: boolean; // an image made from a photo says so first, where nothing beside the button does
  early?: boolean; // drawn before it is asked for, so that the sheet opens at once
};

export function ShareButton({ tree, photos, size: [w, h], name, label, className, asks, early }: Props) {
  const t = useWords();
  const { busy, trouble, work } = useWork();
  const [ready, setReady] = useState(''); // drawn, but too late: the browser wants to be asked again
  const drawn = useRef<{ what: string; image: Promise<Blob>; done?: Blob }>(null);
  const signed = !photos.length && signs(); // never on what is made from someone's photo
  const what = JSON.stringify([tree, photos, w, h, signed]);

  const draw = (): NonNullable<typeof drawn.current> => {
    if (drawn.current?.what === what) return drawn.current;
    const mine: NonNullable<typeof drawn.current> = { what, image: file(tree, w, h, photos, TYPE, signed) };
    mine.image.then(
      (image) => void (mine.done = image),
      () => drawn.current === mine && (drawn.current = null),
    );
    return (drawn.current = mine);
  };
  useEffect(() => {
    if (!early) return;
    const soon = setTimeout(draw, 600);
    return () => clearTimeout(soon);
    // eslint-disable-next-line
  }, [early, what]);

  const share = (): void =>
    void work(async () => {
      const mine = draw();
      // nothing may wait before the sheet when the image is there: the browser opens it only just after a touch
      const image = mine.done ?? (await mine.image);
      try {
        await navigator.share({ files: [new File([image], `${name || 'Imogene'}.jpg`, { type: TYPE })] });
        setReady('');
      } catch (e) {
        const why = e instanceof DOMException ? e.name : '';
        if (why === 'NotAllowedError') return setReady(what);
        if (why !== 'AbortError' && why !== 'InvalidStateError') throw e; // closed again, or open already
      }
    });

  const says = busy && !drawn.current?.done ? t.working : trouble ? t.errors[trouble.code] : ready === what ? t.shareReady : label;
  if (asks && ready !== what) return <SureButton className={className} label={says} sure={t.shareShows} disabled={busy} onAsk={() => void draw()} onSure={share} />;
  return (
    <button className={className} disabled={busy} onClick={share}>
      {says}
    </button>
  );
}
