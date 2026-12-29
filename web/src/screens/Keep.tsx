// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// An image on a page of its own, opened from the garden or the playground.
import { api } from '../api';
import { membrane, outline } from '../membrane';
import { Picture, Trouble, Waiting, useGathered, useSize, useWork } from '../pieces';
import { ratio } from '../studio';
import { useSign } from '../trail';
import { photosOf } from './Pool';
import { type Subject, useTaking } from './taking';

export function Keep({ image }: { image: string }) {
  const { busy, trouble, work } = useWork();
  const [ref, stage] = useSize<HTMLDivElement>();
  const [subject] = useGathered(async (): Promise<Subject & { grows: boolean }> => {
    const family = await api.family(image);
    const itself = family.images[0]!;
    const photos = photosOf(family.photos, [itself]);
    return { image: itself, grows: family.grows, photos, shape: await ratio(photos) };
  }, work);
  const itself = subject?.image;
  // opened by its address alone, it leads to the evolution it grew in, or else to the garden
  const pool = subject?.grows ? ({ screen: 'pool', evolution: itself!.evolution, generation: itself!.generation, image } as const) : undefined;
  useSign(itself ? { tree: itself.tree, photos: subject!.photos, above: pool } : null);
  const { bar, signIn, shape, photos } = useTaking(subject);

  if (signIn) return signIn;
  const width = Math.min(stage.width, stage.height * shape);
  const height = width / shape;
  return (
    <main className="keep">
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
