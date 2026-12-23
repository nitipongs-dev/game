import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  boardFor,
  chooseHeld,
  chooseMove,
  CONFIG,
  createGame,
  finishDraw,
  nextDraw,
  playDraw,
  randomStream,
  shuffled,
  viewFor,
} from '../../src/engine/index.ts';
import type { BotLevel, GameState } from '../../src/engine/index.ts';
import { LEVELS, noiseFrom, playedFor } from './helpers.ts';

/** The same game, except for the order of the numbers that nobody has seen yet. */
function withOtherFuture(state: GameState, seen: number): GameState {
  const twin = structuredClone(state);
  const { deck } = twin.secret;
  twin.secret.deck = [...deck.slice(0, seen), ...shuffled(deck.slice(seen), randomStream(`${deck}`, 'other future'))];
  return twin;
}

/** What playedFor needs to rebuild any moment of any game, just before the next number is drawn. */
const anyMoment = fc.tuple(fc.string(), fc.integer({ min: 2, max: 8 }), fc.nat({ max: 47 }));

describe('the numbers still in the bag', () => {
  it('never change what a bot does', () => {
    let differentFutures = 0;
    fc.assert(
      fc.property(anyMoment, fc.constantFrom<BotLevel>(...LEVELS), fc.nat(), (moment, level, luck) => {
        const state = playedFor(...moment);
        const twin = withOtherFuture(state, state.drawInRound + 1);
        if (`${twin.secret.deck}` !== `${state.secret.deck}`) differentFutures += 1;
        nextDraw(state);
        nextDraw(twin);
        state.players.forEach((_, seat) => {
          expect(playDraw(twin, seat, level, noiseFrom(luck))).toEqual(playDraw(state, seat, level, noiseFrom(luck)));
        });
      }),
      { numRuns: 400 },
    );
    expect(differentFutures).toBeGreaterThan(300);
  });

  it('never change the move made for a player whose time is up', () => {
    fc.assert(
      fc.property(anyMoment, fc.nat(), (moment, luck) => {
        const state = playedFor(...moment);
        const twin = withOtherFuture(state, state.drawInRound + 1);
        nextDraw(state);
        nextDraw(twin);
        expect(finishDraw(twin, 0, noiseFrom(luck))).toEqual(finishDraw(state, 0, noiseFrom(luck)));
      }),
      { numRuns: 200 },
    );
  });

  it('never change what a phone shows', () => {
    fc.assert(
      fc.property(anyMoment, (moment) => {
        const state = playedFor(...moment);
        const twin = withOtherFuture(state, state.drawInRound + 1);
        nextDraw(state);
        nextDraw(twin);
        state.players.forEach((_, seat) => expect(viewFor(twin, seat)).toEqual(viewFor(state, seat)));
      }),
      { numRuns: 200 },
    );
  });
});

describe('the secret part of a game', () => {
  /** Throws as soon as anything touches the seed or the bag. */
  const sealed = (state: GameState): GameState => ({
    ...state,
    secret: new Proxy(state.secret, {
      get: (_, key) => {
        throw new Error(`Somebody looked at secret.${String(key)}`);
      },
    }),
  });

  it('is never read to build a view or to choose a move', () => {
    fc.assert(
      fc.property(anyMoment, fc.nat(), (moment, luck) => {
        const state = playedFor(...moment);
        nextDraw(state);
        state.players.forEach((_, seat) => {
          expect(viewFor(sealed(state), seat)).toEqual(viewFor(state, seat));
          for (const level of LEVELS) {
            const move = chooseMove(boardFor(sealed(state), seat), level, CONFIG, noiseFrom(luck));
            expect(move).toEqual(chooseMove(boardFor(state, seat), level, CONFIG, noiseFrom(luck)));
          }
        });
      }),
      { numRuns: 100 },
    );
  });

  it('is not needed to choose the card to keep back', () => {
    expect(chooseHeld(boardFor(sealed(createGame('sealed', 2)), 0), () => 0.99)).toBe(3);
  });
});

describe('a view', () => {
  it('shows how full the cards of rivals are, but not the cards', () => {
    const state = playedFor('rivals', 3, 20);
    nextDraw(state);
    const { rivals } = viewFor(state, 1);
    expect(rivals.map(({ seat }) => seat)).toEqual([0, 2]);
    for (const rival of rivals) expect(Object.keys(rival).sort()).toEqual(['combo', 'done', 'progress', 'seat']);
  });

  it('counts the balls that everyone can work out', () => {
    const state = playedFor('balls', 2, 9);
    const { ballsLeft } = boardFor(state, 0);
    const left = state.secret.deck.slice(state.drawInRound);
    for (let n = 1; n <= 9; n++) expect(ballsLeft[n]).toBe(left.filter((ball) => ball === n).length);
  });

  it('is a copy, so changing it cannot change the game', () => {
    const state = playedFor('copy', 2, 20);
    nextDraw(state);
    const before = structuredClone(state);
    const view = viewFor(state, 0);
    for (const card of view.cards) card.marked = 0b111111111;
    if (view.held) view.held.marked = 0;
    view.ballsLeft.fill(0);
    view.options.length = 0;
    view.roundRanks.forEach((ranks) => ranks.fill(9));
    view.standings.forEach((row) => row.rounds.fill(9));
    expect(state).toEqual(before);
  });
});
