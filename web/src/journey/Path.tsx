// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The menu: the way through Imogene, always in sight, as a stem that has grown as far as the person has come.
import { Link } from '../pieces';
import type { Place } from '../place';
import { useWords } from '../words';
import { Organism } from './Organism';
import { useMine } from './mine';
import { STAGES, has, opens, stageOf } from './stages';

export function Path({ place }: { place: Place }) {
  const { journey, account } = useMine();
  const say = useWords().journey;
  if (!journey) return null;
  const [own, to, on] = [has(journey), opens(journey, account), stageOf(place)];
  return (
    <nav className="path" aria-label={say.path}>
      {STAGES.map((s) => (
        <span key={s} className={own[s] ? 'leg alive' : 'leg'}>
          <Link to={to[s]} aria-current={s === on ? 'page' : undefined}>
            <Organism stage={s} size={40} />
            {say.stages[s]}
          </Link>
        </span>
      ))}
    </nav>
  );
}
