import { describe, expect, it } from 'vitest';
import { commitment, TIMERS } from '../../src/engine/index.ts';
import type { BotLevel } from '../../src/engine/index.ts';
import { RoomCore } from '../../src/room/core.ts';
import type { RoomEvent, RoomView, Seat } from '../../src/room/core.ts';
import { noiseFrom } from '../engine/helpers.ts';

const human: Seat = { kind: 'human' };
const bot = (level: BotLevel = 'normal'): Seat => ({ kind: 'bot', level, persona: 0 });

/** A room with its own clock. Time only passes when a test says so. */
class Table {
  now = 1_000;
  games = 0;
  readonly core: RoomCore;
  readonly log: { at: number; event: RoomEvent }[] = [];

  constructor(seats: Seat[], seed = 'table') {
    this.core = new RoomCore({ seats, newSeed: () => `${seed}-${this.games++}`, noise: noiseFrom(seats.length) }, this.now);
  }

  view(seat = 0): RoomView {
    return this.core.view(seat);
  }

  /** Lets time pass and does everything that falls due on the way. */
  wait(duration: number): void {
    const end = this.now + duration;
    while (this.core.nextWake() <= end) {
      this.now = Math.max(this.now, this.core.nextWake());
      this.record(this.core.tick(this.now));
    }
    this.now = end;
  }

  waitFor(done: (view: RoomView) => boolean): void {
    for (let step = 0; !done(this.view()); step++) {
      if (step > 10_000) throw new Error('This never happens');
      this.wait(Math.max(0, this.core.nextWake() - this.now));
    }
  }

  send(command: Parameters<RoomCore['command']>[1], seat = 0) {
    const result = this.core.command(seat, command, this.now);
    if (result.ok) this.record(result.events);
    return result;
  }

  /** Makes the first legal move in seat 0 and uses up any Wild. */
  play(seat = 0): void {
    while (this.view(seat).stage === 'mark' && this.view(seat).status !== 'done') {
      const { draw, options } = this.view(seat);
      const move = options.find(({ tokens }) => tokens === 0);
      this.send(move ? { type: 'mark', draw, slot: move.slot, cell: move.cell } : { type: 'pass', draw }, seat);
    }
  }

  private record(events: RoomEvent[]): void {
    for (const event of events) this.log.push({ at: this.now, event });
  }
}

/** A solo table at the first number that the person can mark. */
function atFirstMove(seats: Seat[] = [human, bot(), bot()], seed?: string): Table {
  const table = new Table(seats, seed);
  seats.forEach(({ kind }, seat) => kind === 'human' && table.send({ type: 'hold', index: 0 }, seat));
  table.waitFor(({ stage, status }) => stage === 'mark' && status === 'choosing');
  return table;
}

describe('choosing the card to keep back', () => {
  it('ends as soon as every person has chosen, and the first number comes 3 seconds later', () => {
    const table = new Table([human, human, bot()]);
    table.send({ type: 'hold', index: 3 }, 0);
    expect(table.view().stage).toBe('pick');
    table.send({ type: 'hold', index: 1 }, 1);
    expect(table.view()).toMatchObject({ stage: 'countdown', draw: 0, deadline: table.now + 3000 });
    expect(table.view().cards).toHaveLength(3);
    table.wait(2999);
    expect(table.view().stage).toBe('countdown');
    table.wait(1);
    expect(table.view()).toMatchObject({ stage: 'mark', draw: 1, round: 0 });
  });

  it('chooses for a person who does not answer in time', () => {
    const table = new Table([human, bot()]);
    const time = TIMERS.pick * 1000;
    expect(table.view().deadline - table.now).toBe(time);
    table.wait(time - 1);
    expect(table.view().stage).toBe('pick');
    table.wait(1);
    expect(table.view().stage).toBe('countdown');
    expect(table.view().cards).toHaveLength(3);
  });
});

describe('the time for one number', () => {
  it('is 12 seconds from the moment it can be read', () => {
    const table = atFirstMove();
    expect(table.view().deadline - table.now).toBe((TIMERS.reveal + TIMERS.mark) * 1000);
  });

  it('grows by 5 seconds for a Wild, up to 20 seconds', () => {
    let grown = 0;
    let capped = 0;
    for (let game = 0; game < 30; game++) {
      const table = atFirstMove([human, bot()], `wild-${game}`);
      while (table.view().stage !== 'finished') {
        const start = table.log.findLast(({ event }) => event.type === 'draw')!.at;
        const limit = start + (TIMERS.reveal + TIMERS.maxPerDraw) * 1000;
        while (table.view().stage === 'mark' && table.view().status !== 'done') {
          const before = table.view();
          const { slot, cell } = before.options[0];
          const result = table.send({ type: 'mark', draw: before.draw, slot, cell });
          const wilds = result.ok ? result.events.filter((e) => e.type === 'line' && e.icon === 'wild').length : 0;
          if (table.view().status !== 'wild') continue;
          expect(table.view().deadline).toBe(Math.min(limit, before.deadline + wilds * 5000));
          if (wilds > 0 && table.view().deadline < limit) grown += 1;
          if (table.view().deadline === limit) capped += 1;
        }
        table.waitFor(({ stage, status }) => stage === 'finished' || (stage === 'mark' && status !== 'done'));
      }
    }
    expect(grown).toBeGreaterThan(0);
    expect(capped).toBeGreaterThan(0);
  });

  it('ends with a move made for the person, and the table goes on', () => {
    const table = atFirstMove();
    const { draw } = table.view();
    table.wait((TIMERS.reveal + TIMERS.mark) * 1000);
    expect(table.log.some(({ event }) => event.type === 'timeUp' && event.seat === 0)).toBe(true);
    expect(table.view().stage).toBe('pause');
    table.waitFor(({ stage }) => stage === 'mark');
    expect(table.view().draw).toBe(draw + 1);
  });

  it('is over for moves that arrive late', () => {
    const table = atFirstMove();
    const { draw, options } = table.view();
    const late = { type: 'mark', draw, slot: options[0].slot, cell: options[0].cell } as const;
    table.play();
    table.waitFor((view) => view.stage === 'mark' && view.draw > draw && view.status === 'choosing');
    const before = JSON.stringify(table.view());
    expect(table.send(late)).toEqual({ ok: false, error: 'too-late' });
    expect(table.send({ type: 'pass', draw })).toEqual({ ok: false, error: 'too-late' });
    expect(JSON.stringify(table.view())).toBe(before);
  });
});

describe('bots', () => {
  const movesOf = (table: Table, seat: number) =>
    table.log.filter(({ event }) => 'seat' in event && event.seat === seat && event.type !== 'freeToken');

  it('think for 1.5 to 4 seconds after the number can be read', () => {
    const table = atFirstMove([human, bot('easy'), bot(), bot('hard')]);
    const start = table.now;
    table.wait(TIMERS.reveal * 1000 + TIMERS.botThink.min * 1000 - 1);
    expect([1, 2, 3].flatMap((seat) => movesOf(table, seat)).filter(({ at }) => at >= start)).toEqual([]);
    table.wait((TIMERS.botThink.max - TIMERS.botThink.min) * 1000 + 1);
    expect(table.view().rivals.every(({ done }) => done)).toBe(true);
    expect(table.view()).toMatchObject({ stage: 'mark', status: 'choosing' });
  });

  it('move at once when no person is left to wait for', () => {
    const table = atFirstMove();
    table.wait(TIMERS.reveal * 1000);
    table.play();
    expect(table.view().stage).toBe('pause');
  });

  it('do not move before the number can be read', () => {
    const table = atFirstMove();
    table.play();
    expect(table.view().stage).toBe('mark');
    table.wait(TIMERS.reveal * 1000 - 1);
    expect(table.view().stage).toBe('mark');
    table.wait(1);
    expect(table.view().stage).toBe('pause');
  });
});

describe('a whole game', () => {
  it('reaches the end even if nobody touches the phone', () => {
    const table = new Table([human, bot('easy'), bot('hard')]);
    table.waitFor(({ stage }) => stage === 'finished');
    const view = table.view();
    expect(view.draw).toBe(48);
    expect(view.awards!.champion.length).toBeGreaterThan(0);
    expect(table.core.nextWake()).toBe(Infinity);
    // 23 s to choose, 48 numbers of at most 13.5 + 2.5 s without Wilds, two breaks, and some extra for Wilds.
    expect((table.now - 1000) / 60_000).toBeLessThan(16);
  });

  it('lasts about eight minutes against bots when a person needs five seconds per number', () => {
    const table = atFirstMove([human, bot(), bot(), bot()]);
    while (table.view().stage !== 'finished') {
      if (table.view().stage === 'mark') {
        table.wait((TIMERS.reveal + 5) * 1000);
        table.play();
      }
      table.waitFor(({ stage, status }) => stage === 'finished' || (stage === 'mark' && status !== 'done'));
    }
    const minutes = (table.now - 1000) / 60_000;
    expect(minutes).toBeGreaterThan(6);
    expect(minutes).toBeLessThan(9);
  });

  it('has a 10-second break between rounds that everyone together can cut short', () => {
    const table = new Table([human, human, bot()]);
    table.waitFor(({ stage }) => stage === 'break');
    expect(table.view().deadline - table.now).toBe(TIMERS.roundBreak * 1000);
    table.send({ type: 'ready' }, 1);
    expect(table.view()).toMatchObject({ stage: 'break', ready: [1] });
    table.send({ type: 'ready' }, 0);
    expect(table.view()).toMatchObject({ stage: 'mark', round: 1, ready: [] });

    table.waitFor(({ stage }) => stage === 'break');
    table.wait(TIMERS.roundBreak * 1000);
    expect(table.view()).toMatchObject({ stage: 'mark', round: 2 });
  });

  it('can be played again by the same people with new cards', () => {
    const table = new Table([human, bot()]);
    expect(table.send({ type: 'rematch' })).toEqual({ ok: false, error: 'wrong-phase' });
    const firstHand = table.view().hand;
    table.waitFor(({ stage }) => stage === 'finished');
    expect(table.send({ type: 'rematch' }).ok).toBe(true);
    expect(table.view()).toMatchObject({ stage: 'pick', draw: 0, round: 0, awards: null, roundRanks: [] });
    expect(table.view().hand).toHaveLength(4);
    expect(table.view().hand).not.toEqual(firstHand);
    table.waitFor(({ stage }) => stage === 'finished');
  });
});

describe('what a phone receives', () => {
  it('never holds the seed before the game is over, and proves it afterwards', () => {
    const table = new Table([human, bot()], 'very-secret-seed');
    const promised = table.view().commitment;
    table.waitFor((view) => {
      if (view.stage !== 'finished') expect(JSON.stringify(view)).not.toContain('very-secret-seed');
      return view.stage === 'finished';
    });
    expect(table.view().seed).toBe('very-secret-seed-0');
    expect(commitment(table.view().seed!)).toBe(promised);
  });

  it('cannot be asked for by a bot or an unknown seat', () => {
    const table = new Table([human, bot()]);
    expect(table.send({ type: 'hold', index: 0 }, 1)).toEqual({ ok: false, error: 'unknown-seat' });
    expect(table.send({ type: 'hold', index: 0 }, 7)).toEqual({ ok: false, error: 'unknown-seat' });
  });
});
