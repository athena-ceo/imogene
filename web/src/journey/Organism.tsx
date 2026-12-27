// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// A part of Imogene as it looks for this person: the latest thing of theirs, or a bud that has yet to open.
import { portraitUrl } from '../api';
import { membrane, outline } from '../membrane';
import { Picture } from '../pieces';
import { photosOf } from '../screens/Pool';
import { CHANCE } from '../screens/Start';
import { useMine } from './mine';
import { type Stage, has } from './stages';
import album from './still/album.jpg';
import creature from './still/creature.jpg';
import land from './still/island.jpg';
import life from './still/life.jpg';

/** What there will be, shown until there is something of the person's own. */
const STILL = { creatures: creature, island: land, life, album };

export function Organism({ stage, size }: { stage: Stage; size: number }) {
  const mine = useMine();
  const journey = mine.journey!;
  const { image } = journey;
  const grew = has(journey)[stage] || (stage === 'images' && !!image);
  const taken = { creatures: mine.creature, island: mine.land, life: undefined, album: journey.portrait && portraitUrl(journey.portrait) };
  return (
    <span className={`organ ${grew ? 'grew' : 'closed'}`} style={{ width: size, height: size, borderRadius: outline(membrane(stage)) }}>
      {stage === 'images' ? <Picture tree={image?.tree ?? CHANCE} width={size} height={size} photos={image ? photosOf(image.photos, [image]) : []} /> : <img src={(grew && taken[stage]) || STILL[stage]} alt="" />}
    </span>
  );
}
