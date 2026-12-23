import type { CSSProperties } from 'react';
import { CELLS } from '../../engine/index.ts';
import type { RoomView } from '../../room/core.ts';
import { playersOf } from '../players.ts';
import { formatPoints, useLanguage } from '../text/index.ts';
import { Helmet } from './Helmet.tsx';

/** The other players: points, how full their three cards are, and who is on a combo. Opens the scoreboard. */
export function RivalStrip({ view, onOpen }: { view: RoomView; onOpen: () => void }) {
  const { t } = useLanguage();
  const players = playersOf(view, t);
  return (
    <button
      type="button"
      className={`rivals ${view.rivals.length > 3 ? 'rivals-many' : ''}`}
      aria-label={t.play.scores}
      onClick={onOpen}
    >
      {view.rivals.map(({ seat, progress, combo }) => {
        const { rank, total } = view.standings.find((row) => row.seat === seat)!;
        return (
          <span key={seat} className={`rival ${rank === 1 && total > 0 ? 'rival-first' : ''}`}>
            <Helmet player={players[seat]} />
            <span className="rival-name">{players[seat].name}</span>
            <b>{formatPoints(total)}</b>
            <span className="rival-cards">
              {progress.map((marks, slot) => (
                <i key={slot} style={{ '--full': marks / CELLS } as CSSProperties} />
              ))}
            </span>
            {combo > 1 && <em>×{combo}</em>}
          </span>
        );
      })}
    </button>
  );
}
