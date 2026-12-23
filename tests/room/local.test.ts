import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LocalRoom, secureSeed } from '../../src/room/adapters/local.ts';

describe('a room inside the phone', () => {
  let room: LocalRoom;

  beforeEach(() => {
    vi.useFakeTimers();
    room = new LocalRoom([
      { kind: 'bot', level: 'easy', persona: 0 },
      { kind: 'bot', level: 'normal', persona: 1 },
    ]);
  });

  afterEach(() => {
    room.close();
    vi.useRealTimers();
  });

  const view = () => room.getSnapshot().view;

  it('runs a whole game on its own timers and reports every step', () => {
    let steps = 0;
    room.subscribe(() => (steps += 1));
    vi.advanceTimersByTime(20 * 60_000);
    expect(view().stage).toBe('finished');
    expect(steps).toBeGreaterThan(48);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('stands still while it is paused, and gives back the same time afterwards', () => {
    expect(room.send({ type: 'hold', index: 0 })).toBe(true);
    vi.advanceTimersByTime(3700);
    const { draw, deadline } = view();
    expect(draw).toBe(1);
    const left = deadline - room.now();
    room.pause();
    room.pause();
    vi.advanceTimersByTime(10 * 60_000);
    expect(room.getSnapshot().paused).toBe(true);
    expect(view().draw).toBe(draw);
    expect(room.send({ type: 'pass', draw })).toBe(false);
    room.resume();
    room.resume();
    expect(room.getSnapshot().paused).toBe(false);
    expect(view().deadline - room.now()).toBe(left);
    vi.advanceTimersByTime(20 * 60_000);
    expect(view().stage).toBe('finished');
  });

  it('stops for good when it is closed', () => {
    room.close();
    expect(vi.getTimerCount()).toBe(0);
  });
});

it('makes a different 128-bit seed for every game', () => {
  const seeds = new Set(Array.from({ length: 200 }, secureSeed));
  expect(seeds.size).toBe(200);
  for (const seed of seeds) expect(seed).toMatch(/^[0-9a-f]{32}$/);
});
