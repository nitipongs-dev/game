import { LINES_THROUGH, markedInLine } from '../cards.ts';
import type { GameConfig } from '../config.ts';
import { markCell, passDraw } from '../rules.ts';
import type { GameEvent, GameState, MoveOption } from '../types.ts';
import { boardFor } from '../view.ts';
import type { BoardView } from '../view.ts';
import { moveValue, outlookFor } from './evaluate.ts';

export type BotLevel = 'easy' | 'normal' | 'hard';

/** Returns a number from 0 up to, but not including, 1. */
export type Noise = () => number;

/** How many points of random error each level adds to its judgement. Hard only breaks ties. */
const MISJUDGEMENT = { normal: 6, hard: 0.01 } as const;

function pickBest(moves: readonly MoveOption[], value: (move: MoveOption) => number): MoveOption {
  let best = moves[0];
  let bestValue = -Infinity;
  for (const move of moves) {
    const moveWorth = value(move);
    if (moveWorth > bestValue) [best, bestValue] = [move, moveWorth];
  }
  return best;
}

/** Plays at random half of the time. Otherwise likes cells that are close to closing a line. */
function easyMove(view: BoardView, noise: Noise): MoveOption {
  const exact = view.options.filter((move) => move.tokens === 0);
  const moves = exact.length > 0 ? exact : view.options;
  if (noise() < 0.5) return moves[Math.floor(noise() * moves.length)];
  return pickBest(moves, ({ slot, cell }) => {
    const { marked } = view.cards[slot];
    const nearness = LINES_THROUGH[cell].reduce((sum, line) => sum + [0, 1, 3][markedInLine(marked, line)], 0);
    return nearness + noise() * 0.5;
  });
}

function thoughtfulMove(view: BoardView, level: 'normal' | 'hard', config: GameConfig, noise: Noise): MoveOption {
  const outlook = level === 'hard' ? outlookFor(view, config) : null;
  return pickBest(view.options, (move) => moveValue(view, move, config, outlook) + noise() * MISJUDGEMENT[level]);
}

/** Picks one of `view.options`. The view holds nothing that a person in this seat could not see. */
export function chooseMove(view: BoardView, level: BotLevel, config: GameConfig, noise: Noise): MoveOption | null {
  if (view.options.length === 0) return null;
  return level === 'easy' ? easyMove(view, noise) : thoughtfulMove(view, level, config, noise);
}

/** Index of the starting card to keep back. */
export const chooseHeld = (view: BoardView, noise: Noise): number => Math.floor(noise() * view.hand.length);

function playUntilDone(state: GameState, seat: number, decide: (view: BoardView) => MoveOption | null): GameEvent[] {
  const events: GameEvent[] = [];
  while (state.players[seat].status !== 'done') {
    const move = decide(boardFor(state, seat));
    const result = move ? markCell(state, seat, move.slot, move.cell) : passDraw(state, seat);
    if (!result.ok) throw new Error(`Seat ${seat} made an illegal move: ${result.error}`);
    events.push(...result.events);
  }
  return events;
}

/** Plays one whole draw for a bot, wilds included. */
export const playDraw = (state: GameState, seat: number, level: BotLevel, noise: Noise): GameEvent[] =>
  playUntilDone(state, seat, (view) => chooseMove(view, level, state.config, noise));

/** Finishes the draw for a player whose time is up. It never spends their ±1 tokens. */
export const finishDraw = (state: GameState, seat: number, noise: Noise): GameEvent[] =>
  playUntilDone(state, seat, (view) =>
    chooseMove({ ...view, options: view.options.filter((move) => move.tokens === 0) }, 'normal', state.config, noise),
  );
