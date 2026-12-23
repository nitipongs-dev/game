import { markedCount } from './cards.ts';
import type { Card } from './cards.ts';
import { moveOptions } from './rules.ts';
import { standings } from './scoring.ts';
import type { Standing } from './scoring.ts';
import type { GameState, MoveOption, Phase, SeatStatus } from './types.ts';

/** What a seat may know about the draw and its own cards. This is all a bot ever receives. */
export interface BoardView {
  seat: number;
  phase: Phase;
  round: number;
  drawInRound: number;
  current: number | null;
  /** Balls of each number still in the bag, by number. Index 0 is unused. */
  ballsLeft: number[];
  hand: Card[];
  cards: Card[];
  held: Card | null;
  tokens: number;
  pendingWilds: number;
  combo: number;
  status: SeatStatus;
  options: MoveOption[];
}

export interface RivalView {
  seat: number;
  /** Marked cells on each card in play, FREE cell included. */
  progress: number[];
  combo: number;
  done: boolean;
}

/** Everything one player's phone shows. */
export interface PlayerView extends BoardView {
  standings: Standing[];
  rivals: RivalView[];
  /** Rank of every seat at the end of each finished round. */
  roundRanks: number[][];
}

const copyCard = (card: Card): Card => ({ ...card });

/*
 * Views are built field by field, never by copying the state and deleting the secret part,
 * so a new field in the state stays private until someone adds it here on purpose.
 */

export function boardFor(state: GameState, seat: number): BoardView {
  const player = state.players[seat];
  const ballsLeft = new Array<number>(10).fill(state.config.ballsPerNumber);
  ballsLeft[0] = 0;
  for (const number of state.drawn) ballsLeft[number] -= 1;
  return {
    seat,
    phase: state.phase,
    round: state.round,
    drawInRound: state.drawInRound,
    current: state.current,
    ballsLeft,
    hand: player.hand.map(copyCard),
    cards: player.cards.map(copyCard),
    held: player.held && copyCard(player.held),
    tokens: player.tokens,
    pendingWilds: player.pendingWilds,
    combo: player.combo,
    status: player.status,
    options: moveOptions(state, player),
  };
}

export function viewFor(state: GameState, seat: number): PlayerView {
  return {
    ...boardFor(state, seat),
    standings: standings(state),
    rivals: state.players
      .filter((player) => player.seat !== seat)
      .map((player) => ({
        seat: player.seat,
        progress: player.cards.map((card) => markedCount(card.marked)),
        combo: player.combo,
        done: player.status === 'done',
      })),
    roundRanks: state.roundRanks.map((ranks) => [...ranks]),
  };
}
