import { useState } from 'react';
import type { CSSProperties } from 'react';
import type { RoomView } from '../../room/core.ts';
import { playersOf } from '../players.ts';
import { formatPoints, useLanguage } from '../text/index.ts';
import { Helmet } from './Helmet.tsx';

/** How many places a seat went up since the round before. Null in the first round. */
function climbOf({ roundRanks }: RoomView, seat: number): number | null {
  const [before, now] = roundRanks.slice(-2);
  return now ? before[seat] - now[seat] : null;
}

function Climb({ places }: { places: number | null }) {
  const { t } = useLanguage();
  if (!places) return null;
  const up = places > 0;
  return (
    <span className={`climb ${up ? 'climb-up' : 'climb-down'}`}>
      <svg viewBox="0 0 12 12" role="img" aria-label={up ? t.scores.up(places) : t.scores.down(-places)}>
        <path d={up ? 'M6 2 11 10H1z' : 'M6 10 1 2h10z'} />
      </svg>
      {Math.abs(places)}
    </span>
  );
}

/** Everyone's points. Tapping a player swaps the details for the points of each round. */
export function ScoreTable({ view, showClimb = false }: { view: RoomView; showClimb?: boolean }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState<number | null>(null);
  const players = playersOf(view, t);
  return (
    <table className="scores" style={{ '--seats': players.length } as CSSProperties}>
      <thead>
        <tr>
          <th scope="col" colSpan={2}>
            {t.scores.player}
          </th>
          <th scope="col">{t.scores.inRound(view.round + 1)}</th>
          <th scope="col">{t.scores.fullCards}</th>
          <th scope="col">{t.scores.bonus}</th>
          <th scope="col">{t.scores.total}</th>
        </tr>
      </thead>
      <tbody>
        {view.standings.map(({ seat, rank, total, rounds, fullCards, bonus }) => {
          const player = players[seat];
          return (
            <tr
              key={seat}
              className={player.you ? 'scores-you' : ''}
              onClick={() => setOpen((before) => (before === seat ? null : seat))}
            >
              <td>{rank}</td>
              <th scope="row">
                {/* The click travels up to the row. The button is there for keyboards and screen readers. */}
                <button type="button" className="scores-name" aria-expanded={open === seat}>
                  <Helmet player={player} />
                  {player.name}
                  {showClimb && <Climb places={climbOf(view, seat)} />}
                </button>
              </th>
              {open === seat ? (
                <td colSpan={3} className="scores-rounds">
                  {rounds.map((points, round) => (
                    <span key={round}>
                      <small>R{round + 1}</small> {formatPoints(points)}
                    </span>
                  ))}
                </td>
              ) : (
                <>
                  <td>{formatPoints(rounds.at(-1) ?? 0)}</td>
                  <td>{fullCards}</td>
                  <td>{formatPoints(bonus)}</td>
                </>
              )}
              <td className="scores-total">{formatPoints(total)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
