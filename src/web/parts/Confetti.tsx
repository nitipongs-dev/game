import type { CSSProperties } from 'react';
import type { Player } from '../players.ts';

const PIECES = 54;

/** Paper in the colours of the winners' helmets. It bursts from the podium when the winner steps up. */
export function Confetti({ winners }: { winners: readonly Player[] }) {
  return (
    <div className="confetti" aria-hidden="true">
      {Array.from({ length: PIECES }, (_, piece) => {
        const [aside, up, turns] = [0.618, 0.414, 0.732].map((step) => (piece * step) % 1);
        const path = {
          '--aside': `${(aside - 0.5) * 130}cqw`,
          '--up': `${10 + up * 26}cqh`,
          '--turns': `${(turns - 0.5) * 1800}deg`,
          '--late': `${up * 0.25}s`,
        } as CSSProperties;
        return <i key={piece} className={`colour-${winners[piece % winners.length].colour}`} style={path} />;
      })}
    </div>
  );
}
