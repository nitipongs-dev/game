import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CONFIG } from '../../src/engine/index.ts';
import { LocalRoom } from '../../src/room/adapters/local.ts';
import type { RoomEvent, RoomView } from '../../src/room/core.ts';
import { moveCue, roomCue } from '../../src/web/cues.ts';
import type { Cue } from '../../src/web/cues.ts';

const mark = (seat = 0): RoomEvent => ({ type: 'mark', seat, slot: 0, cell: 0, source: 'number' });
const line = (combo: number, seat = 0): RoomEvent => ({
  type: 'line',
  seat,
  slot: 0,
  line: (combo - 1) % 6,
  combo,
  points: 10 * combo,
  icon: 'none',
});
const fullCard: RoomEvent = { type: 'fullCard', seat: 0, slot: 0, points: 50, nextCardId: 'next' };
const gears = (from: number, to: number) => ({ name: 'gears', from, to });

describe("a player's own move", () => {
  it('clicks when it closes nothing, and does not shake', () => {
    expect(moveCue([mark()], 0)).toEqual({ sound: { name: 'shift' }, buzz: [] });
    expect(moveCue([{ type: 'pass', seat: 0 }], 0)).toEqual({ sound: { name: 'shift' }, buzz: [] });
  });

  it('pulls first gear and shakes once for BINGO!', () => {
    expect(moveCue([mark(), line(1)], 0)).toEqual({ sound: gears(1, 1), buzz: [80] });
  });

  it('changes up and shakes once more for every line of a RUSH!', () => {
    expect(moveCue([mark(), line(1), line(2)], 0)).toEqual({ sound: gears(1, 2), buzz: [60, 50, 60] });
    // A Wild went on with the same number, so the gears go on from where they were.
    expect(moveCue([mark(), line(3)], 0)).toEqual({ sound: gears(3, 3), buzz: [60, 50, 60, 50, 60] });
    expect(moveCue([mark(), line(8)], 0)!.buzz).toHaveLength(2 * 5 - 1);
  });

  it('is all about YO! when a card is full', () => {
    expect(moveCue([mark(), line(1), line(2), fullCard], 0)).toEqual({ sound: { name: 'yo' }, buzz: [400] });
  });

  it('stalls when the time is up, unless the game still closed a line', () => {
    const timeUp: RoomEvent = { type: 'timeUp', seat: 0 };
    expect(moveCue([timeUp, mark()], 0)).toEqual({ sound: { name: 'stall' }, buzz: [] });
    expect(moveCue([timeUp, mark(), line(1)], 0)!.sound).toEqual(gears(1, 1));
    // However long a chain is, its sound has to end with the celebration.
    const chain = [1, 2, 3, 4, 5].flatMap((combo) => [mark(), line(combo)]);
    expect(moveCue([timeUp, ...chain], 0)!.sound).toEqual(gears(3, 5));
  });

  it("is nobody else's business", () => {
    expect(moveCue([mark(1), line(1, 1), { type: 'timeUp', seat: 2 }], 0)).toBeNull();
  });
});

describe('a whole game', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  /** Writes down everything the phone in seat 0 does in one game, together with the events behind it. */
  function play() {
    const room = new LocalRoom([
      { kind: 'bot', level: 'normal', persona: 0 },
      { kind: 'bot', level: 'hard', persona: 1 },
    ]);
    const heard: { cue: Cue; events: readonly RoomEvent[] }[] = [];
    let before = room.getSnapshot().view;
    room.subscribe(() => {
      const { view, events } = room.getSnapshot();
      const cue = roomCue(view, events, before.stage);
      if (cue) heard.push({ cue, events });
      before = view;
    });
    room.send({ type: 'hold', index: 0 });
    while (room.getSnapshot().view.stage !== 'finished') {
      const { stage, draw, options } = room.getSnapshot().view;
      if (stage === 'mark' && options.length > 0) {
        const [{ slot, cell }] = options;
        room.send({ type: 'mark', draw, slot, cell });
      } else {
        vi.advanceTimersByTime(500);
      }
    }
    room.close();
    return { heard, view: before };
  }

  it('starts with the lights, sends a car past with every number, and ends with the finish', () => {
    const { heard } = play();
    const names = heard.map(({ cue }) => cue.sound.name);
    const count = (name: string) => names.filter((other) => other === name).length;
    expect(names[0]).toBe('lights');
    expect(names[1]).toBe('launch');
    expect(names.at(-1)).toBe('finish');
    expect(count('lights')).toBe(1);
    expect(count('launch')).toBe(CONFIG.rounds);
    expect(count('launch') + count('flyby')).toBe(CONFIG.rounds * CONFIG.drawsPerRound);
    expect(count('finish')).toBe(1);
  });

  it('shakes exactly when the player closes a line', () => {
    const { heard } = play();
    for (const { cue, events } of heard.slice(0, -1)) {
      const closed = events.some((event) => event.type === 'line' && event.seat === 0);
      expect(cue.buzz.length > 0).toBe(closed);
    }
  });

  it('shakes for the winner alone at the end', () => {
    const { view } = play();
    const end = (seat: number) => roomCue({ ...view, seat } as RoomView, [], 'pause')!;
    for (const seat of [0, 1, 2]) {
      expect(end(seat).sound).toEqual({ name: 'finish' });
      expect(end(seat).buzz.length > 0).toBe(view.awards!.champion.includes(seat));
    }
  });
});
