import {
  CENTRE,
  chooseHeld,
  boardFor,
  createGame,
  endRound,
  finishDraw,
  holdCard,
  nextDraw,
  playDraw,
  roundComplete,
  startRound,
} from '../../src/engine/index.ts';
import type { BotLevel, Card, GameState, LineIcon, Noise } from '../../src/engine/index.ts';

export const LEVELS: readonly BotLevel[] = ['easy', 'normal', 'hard'];

const LINE_NAMES = ['row1', 'row2', 'row3', 'col1', 'col2', 'col3'] as const;
type LineName = (typeof LINE_NAMES)[number];

let cardsMade = 0;

/**
 * Builds a card from a drawing. An x after a number means marked, and * is the FREE cell:
 *   card('7 1x 2x   3 * 4   5 6 8', { row1: 'wild' })
 */
export function card(drawing: string, icons: Partial<Record<LineName, LineIcon>> = {}): Card {
  const cells = drawing.trim().split(/\s+/);
  if (cells.length !== 9 || cells[CENTRE] !== '*') throw new Error(`Not a card: ${drawing}`);
  return {
    id: `test-${cardsMade++}`,
    kind: 'chain',
    numbers: cells.map((cell) => (cell === '*' ? 0 : Number.parseInt(cell, 10))),
    icons: LINE_NAMES.map((name) => icons[name] ?? 'none'),
    marked: cells.reduce((mask, cell, i) => (cell === '*' || cell.endsWith('x') ? mask | (1 << i) : mask), 0),
  };
}

/** A repeatable source of noise for tests. */
export function noiseFrom(seed: number): Noise {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return (state >>> 8) / 2 ** 24;
  };
}

interface Setup {
  cards?: Card[];
  held?: Card;
  /** The first numbers to come out of the bag. */
  draws?: number[];
  tokens?: number;
}

/** A two-seat game at the start of round 1, arranged for seat 0. */
export function rigged({ cards, held, draws = [], tokens }: Setup = {}): GameState {
  const state = createGame('rigged', 2);
  holdCard(state, 0, 0);
  holdCard(state, 1, 0);
  startRound(state);
  const [player] = state.players;
  if (cards) player.cards = cards;
  if (held) player.held = held;
  if (tokens !== undefined) player.tokens = tokens;
  state.secret.deck.splice(0, draws.length, ...draws);
  return state;
}

/** Lets every seat that is still busy finish, then draws the next number. */
export function drawAgain(state: GameState): void {
  for (const { seat } of state.players) finishDraw(state, seat, noiseFrom(seat));
  nextDraw(state);
}

/** Starts a game and lets bots of mixed levels play `draws` draws. It stops between two draws. */
export function playedFor(seed: string, seats: number, draws: number): GameState {
  const state = createGame(seed, seats);
  const noise = noiseFrom(draws + 1);
  for (let seat = 0; seat < seats; seat++) holdCard(state, seat, chooseHeld(boardFor(state, seat), noise));
  startRound(state);
  for (let draw = 0; draw < draws; draw++) {
    if (roundComplete(state)) {
      endRound(state);
      startRound(state);
    }
    nextDraw(state);
    for (let seat = 0; seat < seats; seat++) playDraw(state, seat, LEVELS[seat % LEVELS.length], noise);
  }
  if (roundComplete(state)) {
    endRound(state);
    startRound(state);
  }
  return state;
}
