import type { RoomView } from '../../room/core.ts';
import type { Player } from '../players.ts';
import { Helmet } from './Helmet.tsx';

interface Props {
  standings: RoomView['standings'];
  players: readonly Player[];
}

/** The best three, with the winner in the middle. Players who share a place stand equally high. */
export function Podium({ standings, players }: Props) {
  return (
    <ol className="podium" aria-hidden="true">
      {standings.slice(0, 3).map(({ seat, rank }) => (
        <li key={seat} className={`podium-${rank}`}>
          <Helmet player={players[seat]} />
          <b>{rank}</b>
        </li>
      ))}
    </ol>
  );
}
