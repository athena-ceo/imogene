// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Taking an image away: in which format, then as a file or through the device's own sheet.
import { useState } from 'react';
import type { Living } from '../api';
import { did } from '../history';
import { Switch, useWork, Trouble } from '../pieces';
import { ShareButton, rememberSigns, sharing, signs } from '../sharing';
import { file } from '../studio';
import { useWords } from '../words';

export const FORMATS = {
  screen: [2560, 1600],
  phone: [1290, 2796],
  square: [2400, 2400],
  a4: [3508, 2480],
  a3: [4960, 3508],
} satisfies Record<string, [number, number]>;
export type Format = keyof typeof FORMATS;

/** Hands a file to the browser, to be saved. */
export function save(blob: Blob, name: string): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

type Props = { how: 'share' | 'download'; image: Living; photos: string[]; name: string; format: Format; onFormat: (f: Format) => void; /** A filter keeps the size of its photo. */ size: [number, number]; filter: boolean };
export function Formats({ how, image, photos, name, format, onFormat, size: [w, h], filter }: Props) {
  const t = useWords();
  const { busy, trouble, work } = useWork();
  const [signed, setSigned] = useState(signs);
  return (
    <div className="taking">
      {!filter && (
        <div className="shapes" role="group" aria-label={t.format}>
          {(Object.keys(FORMATS) as Format[]).map((n) => {
            const [a, b] = FORMATS[n];
            const k = 22 / Math.sqrt(a * b);
            return (
              <button type="button" key={n} aria-pressed={n === format} onClick={() => onFormat(n)}>
                <span style={{ width: a * k, height: b * k }} />
                {t.shapes[n]}
              </button>
            );
          })}
        </div>
      )}
      <p className="size">{t.size(w, h, !filter && (format === 'a4' || format === 'a3'))}</p>
      {how === 'share' && filter && <p className="size">{t.showsPhoto}</p>}
      {how === 'share' && !filter && (
        <Switch
          on={signed}
          says={t.signs}
          onTurn={() => {
            rememberSigns(!signed);
            setSigned(!signed);
          }}
        />
      )}
      {how === 'share' ? (
        <ShareButton className="go" label={sharing(t)} tree={image.tree} photos={photos} size={[w, h]} name={name} />
      ) : (
        <button type="button" className="go" disabled={busy} onClick={() => void work(async () => (save(await file(image.tree, w, h, photos), `${name || 'Imogene'}.png`), did('shared')))}>
          {t.download}
        </button>
      )}
      <Trouble with={trouble} />
    </div>
  );
}
