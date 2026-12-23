import { standings } from './scoring.ts';
import type { GameState } from './types.ts';

/** Seats that earn each title. Players who are still level after the tie-break share it. */
export interface Awards {
  champion: number[];
  /** Most lines closed in one draw, then most combo points. */
  comboMaster: number[];
  /** Most lines closed in the whole game, then most full cards. */
  bingoMaster: number[];
  /** Biggest climb from the end of round 1 to the final ranking. Empty when nobody climbed. */
  comebackKing: number[];
}

/** `merits` holds one [main, tie-break] pair per seat. Nobody wins with a main merit of 0. */
function seatsWithMost(merits: readonly (readonly [number, number])[]): number[] {
  const [best] = [...merits].sort((a, b) => b[0] - a[0] || b[1] - a[1]);
  if (best[0] <= 0) return [];
  return merits.flatMap(([main, tieBreak], seat) => (main === best[0] && tieBreak === best[1] ? [seat] : []));
}

export function awardsFor(state: GameState): Awards {
  if (state.phase !== 'finished') throw new Error('Awards are given when the game is over');
  const first = state.roundRanks[0];
  const last = state.roundRanks[state.roundRanks.length - 1];
  return {
    champion: standings(state).flatMap(({ seat, rank }) => (rank === 1 ? [seat] : [])),
    comboMaster: seatsWithMost(state.players.map(({ score }) => [score.bestCombo, score.comboPoints])),
    bingoMaster: seatsWithMost(state.players.map(({ score }) => [score.lines, score.fullCards])),
    comebackKing: seatsWithMost(first.map((rank, seat) => [rank - last[seat], 0])),
  };
}
