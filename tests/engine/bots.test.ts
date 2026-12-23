import { describe, expect, it } from 'vitest';
import {
  boardFor,
  chooseMove,
  CONFIG,
  endRound,
  finishDraw,
  nextDraw,
  playDraw,
  startRound,
  totalPoints,
} from '../../src/engine/index.ts';
import { chanceDrawn } from '../../src/engine/bots/evaluate.ts';
import { card, LEVELS, noiseFrom, playedFor, rigged } from './helpers.ts';

describe('bot levels', () => {
  it('get stronger from Easy to Normal to Hard', () => {
    const points = { easy: 0, normal: 0, hard: 0 };
    for (let game = 0; game < 120; game++) {
      const state = playedFor(`levels-${game}`, 3, 0);
      const noise = noiseFrom(game);
      for (let round = 0; round < 3; round++) {
        if (round > 0) startRound(state);
        for (let draw = 0; draw < 16; draw++) {
          nextDraw(state);
          LEVELS.forEach((level, seat) => playDraw(state, seat, level, noise));
        }
        endRound(state);
      }
      LEVELS.forEach((level, seat) => (points[level] += totalPoints(state.players[seat].score) / 120));
    }
    expect(points.normal - points.easy).toBeGreaterThan(40);
    expect(points.hard - points.normal).toBeGreaterThan(20);
  });

  it('let Normal and Hard take a full card when one is on offer', () => {
    for (const level of LEVELS.slice(1)) {
      const state = rigged({ cards: [card('7 1 2   3 * 4   5 6 8'), card('7 1x 2x   3x * 4x   5x 6x 8x')], draws: [7] });
      nextDraw(state);
      expect(chooseMove(boardFor(state, 0), level, CONFIG, noiseFrom(1))).toMatchObject({ slot: 1, cell: 0 });
    }
  });

  it('let only Hard notice that a number has run out', () => {
    // Marking 7 leaves one cell open in a Gem row on either card: a 1 above, a 2 below.
    const cards = () => [
      card('7 1 9x   3 * 4   5 6 8', { row1: 'gem' }),
      card('7 2 9x   3 * 4   5 6 8', { row1: 'gem' }),
    ];
    const choice = (level: 'normal' | 'hard', gone: number[]): number => {
      const state = rigged({ cards: cards(), draws: [7] });
      nextDraw(state);
      state.drawn.push(...gone);
      return chooseMove(boardFor(state, 0), level, CONFIG, () => 0)!.slot;
    };
    expect([choice('hard', [1, 1]), choice('hard', [2, 2])]).toEqual([1, 0]);
    expect([choice('normal', [1, 1]), choice('normal', [2, 2])]).toEqual([0, 0]);
  });

  it('keep Easy from spending a token when the number itself fits', () => {
    const state = rigged({ cards: [card('7 1 2   3 * 4   5 6x 8x')], draws: [7], tokens: 3 });
    nextDraw(state);
    for (let luck = 0; luck < 50; luck++) {
      expect(chooseMove(boardFor(state, 0), 'easy', CONFIG, noiseFrom(luck))).toMatchObject({ tokens: 0 });
    }
  });
});

describe('chanceDrawn', () => {
  const choose = (n: number, k: number): number => {
    let ways = 1;
    for (let i = 0; i < k; i++) ways *= (n - i) / (i + 1);
    return k > n ? 0 : ways;
  };

  it('agrees with counting every possible hand', () => {
    for (let balls = 1; balls <= 18; balls++) {
      for (let copies = 0; copies <= Math.min(2, balls); copies++) {
        for (let draws = 0; draws <= balls; draws++) {
          const exact = 1 - choose(balls - copies, draws) / choose(balls, draws);
          expect(chanceDrawn(copies, balls, draws)).toBeCloseTo(exact, 10);
        }
      }
    }
  });
});

describe('when time runs out', () => {
  it('the best cell that needs no token is marked, and waiting Wilds are used', () => {
    const state = rigged({
      cards: [card('7 1x 2x   3 * 4   5 6 8', { row1: 'wild' }), card('6x 7 9   1 * 2   3 4 5')],
      draws: [7],
      tokens: 3,
    });
    nextDraw(state);
    const events = finishDraw(state, 0, noiseFrom(1));
    expect(events.filter(({ type }) => type === 'mark')).toMatchObject([{ slot: 0, cell: 0, source: 'number' }, { source: 'wild' }]);
    expect(state.players[0]).toMatchObject({ status: 'done', tokens: 3 });
  });

  it('the draw is passed rather than spending a token', () => {
    const state = rigged({ cards: [card('6 1 2   3 * 4   5 9 8')], draws: [7], tokens: 2 });
    nextDraw(state);
    expect(finishDraw(state, 0, noiseFrom(1))).toEqual([{ type: 'pass', seat: 0 }]);
    expect(state.players[0].tokens).toBe(2);
  });

  it('nothing changes for a player who has already finished', () => {
    const state = rigged({ cards: [card('1 2 3   4 * 5   6x 8x 9')], draws: [7] });
    nextDraw(state);
    expect(finishDraw(state, 0, noiseFrom(1))).toEqual([]);
  });
});
