import { CELLS, CENTRE, createGame, holdCard, markCell, nextDraw, startRound, withMark } from '../engine/index.ts';
import type { Card, GameEvent, GameState } from '../engine/index.ts';

/*
 * The tutorial plays on cards made by hand, but every tap goes through the real rules.
 * So the lesson can never teach something that the game does not do.
 */

export const STEPS = ['mark', 'line', 'combo', 'shift'] as const;
export type Step = (typeof STEPS)[number];

export interface Lesson {
  state: GameState;
  /** The card on the screen. A full card stays there until the next step. */
  card: Card;
}

const NUMBERS: Record<Step, number> = { mark: 7, line: 4, combo: 3, shift: 5 };

const freeOnly = 1 << CENTRE;

const firstCard: Card = {
  id: 'first',
  kind: 'chain',
  numbers: [1, 8, 3, 7, 0, 4, 6, 2, 9],
  icons: ['wild', 'gem', 'none', 'wild', 'none', 'shift'],
  marked: freeOnly,
};

/** It has every number but 5, so the last step needs the ±1. */
const secondCard: Card = {
  id: 'second',
  kind: 'treasure',
  numbers: [2, 6, 9, 1, 0, 7, 8, 4, 3],
  icons: ['gem', 'wild', 'gem', 'shift', 'none', 'gem'],
  marked: freeOnly,
};

/** Cells that are marked between the second and the third step, as if some numbers had gone by. */
const SKIPPED = [0, 1, 6, 7];

function draw(state: GameState, step: Step): Lesson {
  const [player] = state.players;
  const [card] = player.cards;
  state.current = NUMBERS[step];
  player.status = 'choosing';
  player.combo = 0;
  if (step === 'combo') card.marked = SKIPPED.reduce(withMark, card.marked);
  return { state, card };
}

export function startLesson(): Lesson {
  const state = createGame('tutorial', 2);
  holdCard(state, 0, 0);
  holdCard(state, 1, 0);
  startRound(state);
  nextDraw(state);
  Object.assign(state.players[0], { cards: [{ ...firstCard }], held: { ...secondCard }, tokens: 0 });
  return draw(state, 'mark');
}

export const toStep = ({ state }: Lesson, step: Step): Lesson => draw(structuredClone(state), step);

/** The lesson after a tap, and what the tap did. Null when the cell cannot be marked. */
export function tapCell({ state, card }: Lesson, cell: number): { lesson: Lesson; events: GameEvent[] } | null {
  const next = structuredClone(state);
  const result = markCell(next, 0, 0, cell);
  if (!result.ok) return null;
  const full = result.events.some((event) => event.type === 'fullCard');
  return {
    lesson: { state: next, card: full ? { ...card, marked: 2 ** CELLS - 1 } : next.players[0].cards[0] },
    events: result.events,
  };
}
