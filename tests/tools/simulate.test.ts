import { describe, expect, it } from 'vitest';
import { CONFIG } from '../../src/engine/index.ts';
import { simulateGame } from '../../tools/simulate.ts';
import type { Scenario } from '../../tools/simulate.ts';

const scenario: Scenario = { seats: ['easy', 'normal', 'hard'], games: 1 };

describe('the simulator', () => {
  it('gives the same result for the same game number', () => {
    expect(simulateGame(5, scenario)).toEqual(simulateGame(5, scenario));
    expect(simulateGame(5, scenario)).not.toEqual(simulateGame(6, scenario));
  });

  it('adds up the ladder model to exactly the points of the real game', () => {
    const { line, gem, fullCard } = CONFIG.points;
    for (let game = 0; game < 50; game++) {
      for (const seat of simulateGame(game, scenario).seats) {
        const points = seat.lines * line + seat.comboPoints + seat.gems * gem + seat.fullCards * fullCard;
        expect(seat.after.ladder.at(-1)).toBe(points);
      }
    }
  });

  it('is not held up by bots when nobody else is playing slowly', () => {
    const minutes = (people: number): number => {
      let sum = 0;
      for (let game = 0; game < 30; game++) sum += simulateGame(game, { ...scenario, people }).minutes;
      return sum / 30;
    };
    expect(minutes(1)).toBeLessThan(minutes(3));
  });
});
