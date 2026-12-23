import { describe, expect, it } from 'vitest';
import { awardsFor, standings } from '../../src/engine/index.ts';
import type { GameState, ScoreSheet } from '../../src/engine/index.ts';
import { playedFor } from './helpers.ts';

/** A finished game in which each seat has the given score sheet. */
function finished(sheets: Partial<ScoreSheet>[], firstRoundRanks?: number[]): GameState {
  const state = playedFor('scoring', sheets.length, 0);
  sheets.forEach((sheet, seat) => {
    Object.assign(state.players[seat].score, { rounds: [0, 0, 0] }, sheet);
  });
  const final: number[] = [];
  for (const { seat, rank } of standings(state)) final[seat] = rank;
  state.roundRanks.push(firstRoundRanks ?? final, final, final);
  state.phase = 'finished';
  return state;
}

const order = (state: GameState): [number, number][] => standings(state).map(({ seat, rank }) => [seat, rank]);

describe('standings', () => {
  it('add up: total = lines x 10 + full cards x 50 + bonus', () => {
    for (let game = 0; game < 40; game++) {
      for (const row of standings(playedFor(`sum-${game}`, 2 + (game % 7), 5 + game))) {
        expect(row.total).toBe(row.lines * 10 + row.fullCards * 50 + row.bonus);
        expect(row.total).toBe(row.rounds.reduce((sum, points) => sum + points, 0));
      }
    }
  });

  it('put the highest total first', () => {
    expect(order(finished([{ rounds: [100] }, { rounds: [90, 20] }, { rounds: [50] }]))).toEqual([[1, 1], [0, 2], [2, 3]]);
  });

  it('break ties by full cards, then best combo, then lines', () => {
    const same = { rounds: [100], fullCards: 1, bestCombo: 3, lines: 5 };
    const table = [same, { ...same, lines: 6 }, { ...same, bestCombo: 4, lines: 1 }, { ...same, fullCards: 2, bestCombo: 1 }];
    expect(order(finished(table))).toEqual([[3, 1], [2, 2], [1, 3], [0, 4]]);
  });

  it('let players share a place when nothing separates them', () => {
    const same = { rounds: [100], fullCards: 1, bestCombo: 3, lines: 5 };
    expect(order(finished([{ rounds: [10] }, same, same]))).toEqual([[1, 1], [2, 1], [0, 3]]);
  });
});

describe('awards', () => {
  it('go to the best total, the best combo, the most lines and the biggest climb', () => {
    const state = finished(
      [
        { rounds: [500], bestCombo: 3, lines: 30 },
        { rounds: [400], bestCombo: 6, lines: 31 },
        { rounds: [300], bestCombo: 5, lines: 40 },
      ],
      [3, 1, 2],
    );
    expect(awardsFor(state)).toEqual({ champion: [0], comboMaster: [1], bingoMaster: [2], comebackKing: [0] });
  });

  it('use combo points and full cards to separate level players', () => {
    const state = finished([
      { rounds: [500], bestCombo: 5, comboPoints: 200, lines: 40, fullCards: 6 },
      { rounds: [400], bestCombo: 5, comboPoints: 250, lines: 40, fullCards: 7 },
      { rounds: [300], bestCombo: 5, comboPoints: 250, lines: 40, fullCards: 7 },
    ]);
    expect(awardsFor(state)).toMatchObject({ comboMaster: [1, 2], bingoMaster: [1, 2] });
  });

  it('leave out a comeback when nobody climbed', () => {
    expect(awardsFor(finished([{ rounds: [20] }, { rounds: [10] }])).comebackKing).toEqual([]);
  });

  it('wait for the end of the game', () => {
    expect(() => awardsFor(playedFor('early', 2, 3))).toThrow();
  });
});
