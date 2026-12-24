import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CONFIG, TIMERS } from '../../src/engine/index.ts';
import { LocalRoom } from '../../src/room/adapters/local.ts';
import { newStats, reportText, track } from '../../src/web/playtest.ts';
import type { Report } from '../../src/web/playtest.ts';
import { TEXTS } from '../../src/web/text/index.ts';
import type { Lang } from '../../src/web/text/index.ts';

const THINKING = 3000;

/** Plays a whole game, answering every number after three seconds, except those in `ignored`. */
function play(ignored: (draw: number) => boolean = () => false) {
  const room = new LocalRoom([
    { kind: 'bot', level: 'easy', persona: 0 },
    { kind: 'bot', level: 'easy', persona: 3 },
    { kind: 'bot', level: 'hard', persona: 6 },
  ]);
  const stats = newStats(room.now());
  room.subscribe(() => {
    const { view, events } = room.getSnapshot();
    track(stats, view, events, room.now());
  });
  const answered: number[] = [];
  room.send({ type: 'hold', index: 0 });
  for (let shown = 0; room.getSnapshot().view.stage !== 'finished'; ) {
    const { stage, draw, status } = room.getSnapshot().view;
    if (stage !== 'mark' || status === 'done' || ignored(draw)) {
      vi.advanceTimersByTime(100);
      continue;
    }
    if (draw !== shown) {
      shown = draw;
      answered.push(draw);
      vi.advanceTimersByTime(THINKING);
    }
    const { options } = room.getSnapshot().view;
    const move = options.find(({ tokens }) => tokens === 0);
    room.send(move ? { type: 'mark', draw, slot: move.slot, cell: move.cell } : { type: 'pass', draw });
  }
  const { view } = room.getSnapshot();
  room.close();
  return { stats, view, answered };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const reportOf = (lang: Lang, change: Partial<Report> = {}) => {
  const { stats, view } = play();
  return reportText(
    {
      view,
      stats,
      visit: { tutorial: { time: 47_000, skipped: false }, firstMark: 92_400 },
      game: 1,
      wantsMore: 'yes',
      understood: 'tutorial',
      screen: { width: 390, height: 664 },
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_1 like Mac OS X) AppleWebKit/605.1.15',
      sound: true,
      played: 143,
      vibration: false,
      ...change,
    },
    TEXTS[lang],
  );
};

describe('the numbers of a game', () => {
  it('times every answer from the moment the number came out', () => {
    const { stats, answered } = play();
    expect(stats.thinking).toHaveLength(answered.length);
    for (const time of stats.thinking) expect(time).toBeGreaterThanOrEqual(THINKING);
    for (const time of stats.thinking) expect(time).toBeLessThanOrEqual(THINKING + 100);
    expect(stats.timeUps).toBe(0);
    // Every game is another one, so this only counts what no game can do without.
    const between = TIMERS.gameStart + (CONFIG.rounds - 1) * TIMERS.roundBreak;
    const shortest = between * 1000 + answered.length * (THINKING + TIMERS.celebrate.plain * 1000);
    expect(stats.end! - stats.start).toBeGreaterThanOrEqual(shortest);
    expect(stats.end! - stats.start).toBeLessThan(shortest + 60_000);
  });

  it('counts a time-out as such and not as an answer', () => {
    const { stats, answered } = play((draw) => draw % 4 === 0);
    expect(stats.timeUps).toBeGreaterThan(5);
    expect(stats.thinking).toHaveLength(answered.length);
  });
});

describe('the text that testers send', () => {
  it.each(['th', 'en'] as const)('holds the numbers and answers, but nobody\'s name (%s)', (lang) => {
    const text = reportOf(lang);
    const t = TEXTS[lang];
    expect(text.split('\n')).toHaveLength(8);
    for (const part of ['0:47', '1:32', '390×664 iPhone', t.feedback.wantsMore.yes, t.feedback.understood.tutorial]) {
      expect(text).toContain(part);
    }
    expect(text).toContain(`${t.levels.easy} 2, ${t.levels.hard} 1`);
    for (const name of [...t.bots, 'Mozilla', '19_1']) expect(text).not.toContain(name);
    expect(text).not.toMatch(/undefined|null|NaN|\[object/);
  });

  it('says whether the game could be heard and felt', () => {
    expect(reportOf('en')).toMatch(/Sound: on \(143 played\), vibration: off$/);
    expect(reportOf('th', { sound: false, played: 0, vibration: true })).toMatch(/เสียง: ปิด \(เล่นไป 0 ครั้ง\) สั่น: เปิด$/);
  });

  it('says which phone it was, and whether the game ran inside LINE', () => {
    const inLine = (userAgent: string) => reportOf('en', { userAgent }).split('\n').at(-2);
    expect(inLine('Mozilla/5.0 (iPhone; CPU iPhone OS 26_5 like Mac OS X) Safari Line/16.0.0')).toBe('Screen: 390×664 iPhone (LINE)');
    expect(inLine('Mozilla/5.0 (Linux; Android 16; K; wv) Safari/537.36 Line/16.0.0/IAB')).toBe('Screen: 390×664 Android (LINE)');
    expect(inLine('Mozilla/5.0 (Linux; Android 16; K) Chrome/145.0.0.0 Mobile Safari/537.36')).toBe('Screen: 390×664 Android');
  });

  it('leaves out the first mark after the first game, and says when the tutorial was skipped', () => {
    const text = reportOf('en', { game: 2, visit: { tutorial: { time: 4000, skipped: true }, firstMark: 92_400 } });
    expect(text).toContain('tutorial skipped at 0:04');
    expect(text).not.toContain('1:32');
  });

  it('works for someone who answers nothing, on a phone it does not know', () => {
    const text = reportOf('en', {
      visit: { tutorial: null, firstMark: null },
      wantsMore: null,
      understood: null,
      userAgent: 'something else',
    });
    expect(text).toContain('Another game: - / Rules made sense: -');
    expect(text).toMatch(/390×664$/m);
  });
});
