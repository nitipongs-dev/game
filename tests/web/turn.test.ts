import { describe, expect, it } from 'vitest';
import type { RoomEvent } from '../../src/room/core.ts';
import { NEW_TURN, nextTurn } from '../../src/web/turn.ts';
import type { Turn } from '../../src/web/turn.ts';

const mark = (slot = 0, source: 'number' | 'wild' = 'number', seat = 0): RoomEvent => ({
  type: 'mark',
  seat,
  slot,
  cell: 0,
  source,
});
const line = (combo: number, icon: 'gem' | 'wild' | 'none' = 'none', slot = 0, seat = 0): RoomEvent => ({
  type: 'line',
  seat,
  slot,
  line: combo - 1,
  combo,
  points: 10 * combo,
  icon,
});
const fullCard = (slot = 0): RoomEvent => ({ type: 'fullCard', seat: 0, slot, points: 50, nextCardId: 'next' });

const after = (events: RoomEvent[], turn: Turn = NEW_TURN, tokens = 1) => nextTurn(turn, events, 0, tokens);

describe('what a player did with a number', () => {
  it('says nothing when a mark closes no line', () => {
    expect(after([mark()])).toMatchObject({ points: 0, shouts: [], note: null });
  });

  it('shouts BINGO! for the first line and counts the Gem', () => {
    const turn = after([mark(2), line(1, 'gem', 2)]);
    expect(turn.points).toBe(40);
    expect(turn.shouts).toEqual([{ slot: 2, word: 'BINGO!', combo: 1, points: 40, lines: [0] }]);
  });

  it('shouts RUSH! once a number closes a second line, also when a later mark closes it', () => {
    const first = after([mark(), line(1, 'wild')]);
    const second = after([mark(1, 'wild'), line(2, 'none', 1)], first);
    expect(second.points).toBe(30);
    expect(second.shouts).toEqual([{ slot: 1, word: 'RUSH!', combo: 2, points: 20, lines: [1] }]);
    expect(second.beat).toBe(first.beat + 1);
  });

  it('shouts YO! for a full card, whatever else the mark did', () => {
    const turn = after([mark(), line(1), line(2), fullCard()]);
    expect(turn.shouts).toMatchObject([{ word: 'YO!', combo: 2, points: 80, lines: [0, 1] }]);
  });

  it('starts from zero at the next number', () => {
    const turn = after([{ type: 'draw', draw: 2, number: 5 }], after([mark(), line(1)]));
    expect(turn).toMatchObject({ points: 0, shouts: [], note: null });
  });

  it('keeps the shout on the card while the others play', () => {
    const mine = after([mark(), line(1)]);
    expect(after([mark(0, 'number', 1), line(1, 'gem', 0, 1)], mine)).toEqual(mine);
  });

  it('explains every turn that ends without a mark', () => {
    expect(after([{ type: 'pass', seat: 0 }]).note).toBe('pass');
    expect(after([{ type: 'freeToken', seat: 0 }], NEW_TURN, 2).note).toBe('free');
    expect(after([{ type: 'freeToken', seat: 0 }], NEW_TURN, 3).note).toBe('full');
    expect(after([{ type: 'freeToken', seat: 1 }]).note).toBeNull();
  });

  it('remembers that the room moved when the time ran out, together with what that was worth', () => {
    const turn = after([{ type: 'timeUp', seat: 0 }, mark(), line(1, 'wild'), mark(1, 'wild'), line(2, 'none', 1)]);
    expect(turn).toMatchObject({ note: 'timeUp', points: 30 });
    expect(turn.shouts.map(({ slot, word }) => [slot, word])).toEqual([
      [0, 'BINGO!'],
      [1, 'RUSH!'],
    ]);
  });
});
