import type { CSSProperties } from 'react';
import type { Shout } from '../turn.ts';

/** The word that pops up over a card. Give it a new key for every shout, or it will not pop again. */
export function ShoutPop({ shout }: { shout: Shout }) {
  return (
    <div
      className={`shout shout-${shout.word.replace('!', '').toLowerCase()}`}
      style={{ '--combo': Math.min(shout.combo, 5) } as CSSProperties}
      aria-hidden="true"
    >
      <b>
        {shout.word}
        {shout.combo > 1 && <i>×{shout.combo}</i>}
      </b>
      <span>+{shout.points}</span>
    </div>
  );
}
