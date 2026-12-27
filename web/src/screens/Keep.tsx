// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// An image on a page of its own, opened from the garden or the playground.
import { useState } from 'react';
import { type Individual, api } from '../api';
import { membrane, outline } from '../membrane';
import { Link, Picture, Trouble, Waiting, useGathered, useSize, useWork } from '../pieces';
import { type Place, cameFrom } from '../place';
import { ratio } from '../studio';
import { useWords } from '../words';
import { photosOf } from './Pool';
import { type Subject, useTaking } from './taking';

export function Keep({ image }: { image: string }) {
  const { busy, trouble, work } = useWork();
  const [ref, stage] = useSize<HTMLDivElement>();
  const [from] = useState(cameFrom);
  const [subject] = useGathered(async (): Promise<Subject> => {
    const family = await api.family(image);
    const itself = family.images[0]!;
    const photos = photosOf(family.photos, [itself]);
    return { image: itself, photos, shape: await ratio(photos) };
  }, work);
  const { bar, signIn, shape, photos } = useTaking(subject);

  if (signIn) return signIn;
  const width = Math.min(stage.width, stage.height * shape);
  const height = width / shape;
  return (
    <main className="keep">
      {subject && <Back from={from} image={subject.image} />}
      <div className="stage" ref={ref}>
        {subject && width > 0 && (
          <div className="frame" style={{ width, height, borderRadius: outline(membrane(image), 0.05) }}>
            <Picture tree={subject.image.tree} width={width} height={height} photos={photos} />
          </div>
        )}
      </div>
      <div className="foot take">{bar}</div>
      <Trouble with={trouble} />
      <Waiting when={busy} />
    </main>
  );
}

/** The way back to where the image was opened, or else to the evolution it grew in. */
function Back({ from, image }: { from: Place | null; image: Individual }) {
  const t = useWords();
  const names: Partial<Record<Place['screen'], string>> = { pool: t.backTo.evolution, garden: t.backTo.garden, playground: t.backTo.playground };
  const name = from && names[from.screen];
  return (
    <Link className="return" back={!!name} to={name ? from : { screen: 'pool', evolution: image.evolution, generation: image.generation, image: image.id }}>
      {name ?? t.backTo.evolution}
    </Link>
  );
}
