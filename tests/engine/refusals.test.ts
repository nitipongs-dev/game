import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { markCell, moveOptions, nextDraw } from '../../src/engine/index.ts';
import { playedFor } from './helpers.ts';

describe('moves that are not allowed', () => {
  it('are refused and change nothing, whatever a phone sends', () => {
    const anyNumber = fc.oneof(fc.integer({ min: -2, max: 10 }), fc.double(), fc.constant(Number.NaN));
    fc.assert(
      fc.property(fc.nat({ max: 47 }), anyNumber, anyNumber, anyNumber, (draws, seat, slot, cell) => {
        const state = playedFor('refused', 3, draws);
        nextDraw(state);
        const player = state.players[seat];
        const offered = player && moveOptions(state, player).some((move) => move.slot === slot && move.cell === cell);
        const before = structuredClone(state);
        const result = markCell(state, seat, slot, cell);
        expect(result.ok).toBe(Boolean(offered));
        if (!result.ok) expect(state).toEqual(before);
      }),
      { numRuns: 300 },
    );
  });
});
