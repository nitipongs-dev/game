import { describe, expect, it } from 'vitest';
import {
  CONFIG,
  createDeck,
  createGame,
  endRound,
  finishDraw,
  holdCard,
  isMarked,
  markCell,
  moveOptions,
  nextDraw,
  passDraw,
  roundComplete,
  startRound,
  totalPoints,
} from '../../src/engine/index.ts';
import type { GameState } from '../../src/engine/index.ts';
import { card, drawAgain, noiseFrom, rigged } from './helpers.ts';

const points = (state: GameState, seat = 0): number => totalPoints(state.players[seat].score);
const cellsOffered = (state: GameState): number[] => moveOptions(state, state.players[0]).map(({ cell }) => cell);

describe('setting up', () => {
  it('deals four cards and one ±1 token to every seat', () => {
    for (const { hand, tokens } of createGame('setup', 8).players) {
      expect(hand.map(({ kind }) => kind).sort()).toEqual(['chain', 'chain', 'treasure', 'treasure']);
      expect(tokens).toBe(1);
    }
  });

  it.each([1, 9, 2.5, Number.NaN])('refuses a game for %s players', (seats) => {
    expect(() => createGame('setup', seats)).toThrow(RangeError);
  });

  it('keeps one card back and puts the other three in play', () => {
    const state = createGame('setup', 2);
    const [a, b, c, d] = state.players[0].hand;
    expect(holdCard(state, 0, 2)).toEqual({ ok: true, events: [] });
    expect(state.players[0]).toMatchObject({ held: c, cards: [a, b, d], hand: [] });
  });

  it('refuses a second choice, a missing card and a missing seat', () => {
    const state = createGame('setup', 2);
    expect(holdCard(state, 0, 4)).toEqual({ ok: false, error: 'illegal-move' });
    expect(holdCard(state, 5, 0)).toEqual({ ok: false, error: 'unknown-seat' });
    holdCard(state, 0, 0);
    expect(holdCard(state, 0, 1)).toEqual({ ok: false, error: 'already-done' });
  });

  it('waits for every seat before the first round', () => {
    const state = createGame('setup', 2);
    holdCard(state, 0, 0);
    expect(() => startRound(state)).toThrow();
    holdCard(state, 1, 0);
    startRound(state);
    expect(state.phase).toBe('draw');
    expect(holdCard(state, 0, 1)).toEqual({ ok: false, error: 'wrong-phase' });
  });
});

describe('marking a cell', () => {
  it('marks the number that was drawn and ends the turn', () => {
    const state = rigged({ cards: [card('7 1 2   3 * 4   5 6 8')], draws: [7] });
    nextDraw(state);
    expect(markCell(state, 0, 0, 0)).toEqual({
      ok: true,
      events: [{ type: 'mark', seat: 0, slot: 0, cell: 0, source: 'number' }],
    });
    expect(isMarked(state.players[0].cards[0].marked, 0)).toBe(true);
    expect(state.players[0]).toMatchObject({ status: 'done', tokens: 1 });
    expect(markCell(state, 0, 0, 1)).toEqual({ ok: false, error: 'already-done' });
  });

  it('spends a ±1 token to mark a neighbour of the number', () => {
    const state = rigged({ cards: [card('7 1 2   3 * 4   5 6 8')], draws: [7], tokens: 2 });
    nextDraw(state);
    expect(moveOptions(state, state.players[0])).toEqual([
      { slot: 0, cell: 0, tokens: 0 },
      { slot: 0, cell: 7, tokens: 1 },
      { slot: 0, cell: 8, tokens: 1 },
    ]);
    expect(markCell(state, 0, 0, 8)).toMatchObject({ ok: true, events: [{ source: 'shift' }] });
    expect(state.players[0].tokens).toBe(1);
  });

  it('does not offer neighbours to a player without tokens', () => {
    const state = rigged({ cards: [card('7 1 2   3 * 4   5 6 8')], draws: [7], tokens: 0 });
    nextDraw(state);
    expect(cellsOffered(state)).toEqual([0]);
  });

  it('does not treat 9 and 1 as neighbours, nor the FREE cell as 0', () => {
    const state = rigged({ cards: [card('1 2 3   4 * 5   6 7 9')], draws: [9, 1], tokens: 3 });
    nextDraw(state);
    expect(cellsOffered(state)).toEqual([8]);
    drawAgain(state);
    expect(cellsOffered(state)).toEqual([0, 1]);
  });

  it('refuses everything that is not offered and changes nothing', () => {
    const state = rigged({ cards: [card('7 1x 2   3 * 4   5 6 8')], draws: [1] });
    nextDraw(state);
    const before = structuredClone(state);
    const refused = [[0, 1], [0, 4], [0, 0], [0, 9], [0, -1], [0, 0.5], [0, Number.NaN], [1, 2], [-1, 2], [Number.NaN, 2]];
    for (const [slot, cell] of refused) {
      expect(markCell(state, 0, slot, cell)).toEqual({ ok: false, error: 'illegal-move' });
    }
    expect(markCell(state, 2, 0, 2)).toEqual({ ok: false, error: 'unknown-seat' });
    expect(state).toEqual(before);
  });

  it('refuses moves before the first draw', () => {
    const state = rigged();
    expect(markCell(state, 0, 0, 0)).toEqual({ ok: false, error: 'wrong-phase' });
    expect(passDraw(state, 0)).toEqual({ ok: false, error: 'wrong-phase' });
  });
});

describe('closing lines', () => {
  it('pays 10 for one line', () => {
    const state = rigged({ cards: [card('7 1x 2x   3 * 4   5 6 8')], draws: [7] });
    nextDraw(state);
    markCell(state, 0, 0, 0);
    expect(points(state)).toBe(10);
  });

  it('pays 10 and 20 when one cell closes a row and a column', () => {
    const state = rigged({ cards: [card('7 1x 2x   3x * 4   5x 6 8')], draws: [7] });
    nextDraw(state);
    markCell(state, 0, 0, 0);
    expect(points(state)).toBe(30);
    expect(state.players[0].score).toMatchObject({ lines: 2, comboPoints: 10, bestCombo: 2 });
  });

  it('pays the 110 points of the example in the rules', () => {
    const state = rigged({ cards: [card('7 1 2x   3x * 4x   5x 6x 8x', { col1: 'wild' })], draws: [7] });
    nextDraw(state);
    expect(markCell(state, 0, 0, 0)).toMatchObject({
      ok: true,
      events: [{ type: 'mark' }, { type: 'line', combo: 1, points: 10, icon: 'wild' }],
    });
    expect(state.players[0].status).toBe('wild');
    expect(markCell(state, 0, 0, 1)).toMatchObject({
      ok: true,
      events: [
        { type: 'mark', source: 'wild' },
        { type: 'line', combo: 2, points: 20 },
        { type: 'line', combo: 3, points: 30 },
        { type: 'fullCard', points: 50 },
      ],
    });
    expect(points(state)).toBe(110);
  });

  it('starts counting again on the next draw', () => {
    const state = rigged({ cards: [card('7 1x 2x   3 * 4x   5 6 8')], draws: [7, 3] });
    nextDraw(state);
    markCell(state, 0, 0, 0);
    drawAgain(state);
    markCell(state, 0, 0, 3);
    expect(points(state)).toBe(20);
    expect(state.players[0].score.bestCombo).toBe(1);
  });

  it('adds 30 for a Gem', () => {
    const state = rigged({ cards: [card('7 1x 2x   3 * 4   5 6 8', { row1: 'gem' })], draws: [7] });
    nextDraw(state);
    markCell(state, 0, 0, 0);
    expect(points(state)).toBe(40);
    expect(state.players[0].score.gems).toBe(1);
  });

  it.each([
    [0, 1],
    [2, 3],
    [3, 3],
  ])('turns %i tokens into %i with a ±1 icon', (tokens, after) => {
    const state = rigged({ cards: [card('7 1x 2x   3 * 4   5 6 8', { row1: 'shift' })], draws: [7], tokens });
    nextDraw(state);
    markCell(state, 0, 0, 0);
    expect(state.players[0].tokens).toBe(after);
  });
});

describe('Wild', () => {
  it('marks any open cell on any card at once, without a token', () => {
    const state = rigged({
      cards: [card('7 1x 2x   3 * 4   5 6 8', { row1: 'wild' }), card('1 2 3   4 * 5   6 8 9')],
      draws: [7],
    });
    nextDraw(state);
    markCell(state, 0, 0, 0);
    expect(moveOptions(state, state.players[0])).toHaveLength(5 + 8);
    expect(passDraw(state, 0)).toEqual({ ok: false, error: 'illegal-move' });
    expect(markCell(state, 0, 1, 8)).toMatchObject({ ok: true, events: [{ source: 'wild' }] });
    expect(state.players[0]).toMatchObject({ status: 'done', tokens: 1, pendingWilds: 0 });
  });

  it('can wait in line behind another Wild', () => {
    const state = rigged({
      cards: [card('7 1x 2x   3x * 4   5x 6 8', { row1: 'wild', col1: 'wild' })],
      draws: [7],
    });
    nextDraw(state);
    markCell(state, 0, 0, 0);
    expect(state.players[0]).toMatchObject({ status: 'wild', pendingWilds: 2 });
    markCell(state, 0, 0, 5);
    markCell(state, 0, 0, 7);
    // Lines 1 and 2, then the middle row as line 3 and the middle column as line 4.
    expect(points(state)).toBe(10 + 20 + 30 + 40);
    expect(state.players[0].status).toBe('done');
  });
});

describe('full cards', () => {
  const lastCell = '7 1x 2x   3x * 4x   5x 6x 8x';

  it('pay 50 and bring in the card kept back', () => {
    const held = card('1 2 3   4 * 5   6 7 8');
    const state = rigged({ cards: [card(lastCell)], held, draws: [7] });
    nextDraw(state);
    expect(markCell(state, 0, 0, 0)).toMatchObject({ events: [{}, {}, {}, { type: 'fullCard', nextCardId: held.id }] });
    expect(points(state)).toBe(10 + 20 + 50);
    expect(state.players[0]).toMatchObject({ cards: [held], held: null });
  });

  it('are replaced from the supply once the card kept back is gone', () => {
    const state = rigged({ cards: [card(lastCell), card(lastCell)], draws: [7, 7] });
    nextDraw(state);
    markCell(state, 0, 0, 0);
    drawAgain(state);
    markCell(state, 0, 1, 0);
    expect(state.players[0].cards[1].id).toBe('0-4');
  });

  it('let a waiting Wild mark the new card straight away', () => {
    const held = card('1 2 3   4 * 5   6 7 8');
    const state = rigged({ cards: [card(lastCell, { row1: 'wild' })], held, draws: [7] });
    nextDraw(state);
    markCell(state, 0, 0, 0);
    expect(cellsOffered(state)).toEqual([0, 1, 2, 3, 5, 6, 7, 8]);
    expect(markCell(state, 0, 0, 0).ok).toBe(true);
    expect(isMarked(held.marked, 0)).toBe(true);
  });
});

describe('a draw that is hard to use', () => {
  const without7 = '1 2 3   4 * 5   6x 8x 9';

  it('gives a free token when no cell can be marked, up to three', () => {
    const state = rigged({ cards: [card(without7)], draws: [7, 7], tokens: 2 });
    expect(nextDraw(state)).toContainEqual({ type: 'freeToken', seat: 0 });
    expect(state.players[0]).toMatchObject({ status: 'done', tokens: 3 });
    drawAgain(state);
    expect(state.players[0].tokens).toBe(3);
  });

  it('may be passed when only a token could help, without a free token', () => {
    const state = rigged({ cards: [card(without7)], draws: [5], tokens: 1 });
    state.players[0].cards = [card('1 2 3   4 * 5x   6 8 9')];
    nextDraw(state);
    expect(cellsOffered(state)).toEqual([3, 6]);
    expect(passDraw(state, 0)).toEqual({ ok: true, events: [{ type: 'pass', seat: 0 }] });
    expect(state.players[0]).toMatchObject({ status: 'done', tokens: 1 });
    expect(passDraw(state, 0)).toEqual({ ok: false, error: 'already-done' });
  });

  it('may not be passed when the number itself can be marked', () => {
    const state = rigged({ cards: [card(without7)], draws: [5] });
    nextDraw(state);
    expect(passDraw(state, 0)).toEqual({ ok: false, error: 'illegal-move' });
  });
});

describe('rounds', () => {
  const playRound = (state: GameState): void => {
    for (let draw = 0; draw < 16; draw++) drawAgain(state);
    for (const { seat } of state.players) finishDraw(state, seat, noiseFrom(seat));
  };

  it('last 16 draws, and the game lasts three rounds', () => {
    const state = rigged();
    for (const phase of ['roundEnd', 'roundEnd', 'finished']) {
      playRound(state);
      expect(roundComplete(state)).toBe(true);
      expect(() => nextDraw(state)).toThrow();
      endRound(state);
      expect(state.phase).toBe(phase);
      if (phase === 'roundEnd') startRound(state);
    }
    expect(state.players[0].score.rounds).toHaveLength(3);
    expect(state.roundRanks).toHaveLength(3);
    expect(() => startRound(state)).toThrow();
    expect(markCell(state, 0, 0, 0)).toEqual({ ok: false, error: 'wrong-phase' });
  });

  it('refill the bag in a new order but keep cards and tokens', () => {
    const state = rigged();
    const firstBag = [...state.secret.deck];
    playRound(state);
    endRound(state);
    const { cards, held, tokens } = structuredClone(state.players[0]);
    startRound(state);
    expect(state).toMatchObject({ round: 1, drawInRound: 0, drawn: [], current: null });
    expect(state.players[0]).toMatchObject({ cards, held, tokens });
    expect(state.secret.deck).not.toEqual(firstBag);
    expect(state.secret.deck).toEqual(createDeck('rigged', 1, CONFIG));
  });

  it('do not move on while someone is still choosing', () => {
    const state = rigged({ cards: [card('7 1 2   3 * 4   5 6 8')], draws: [7] });
    nextDraw(state);
    expect(() => nextDraw(state)).toThrow();
    expect(() => endRound(state)).toThrow();
  });
});
