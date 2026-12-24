import type { BotLevel } from '../engine/index.ts';
import type { RoomEvent, RoomView } from '../room/core.ts';
import { BRAND } from './brand.ts';
import { formatPoints } from './text/index.ts';
import type { Text } from './text/index.ts';

/*
 * Numbers that help to tune the game. They hold no names, they stay on the phone, and they only
 * leave it when the player copies or shares the text on purpose.
 */

export type WantsMore = 'yes' | 'maybe' | 'no';
export type Understood = 'tutorial' | 'round' | 'never';

/** One game, in milliseconds of the room's clock. Pauses do not count. */
export interface GameStats {
  start: number;
  end: number | null;
  /** When the current number came out. */
  shown: number;
  /** Time from seeing a number to answering it, for every number that the person answered. */
  thinking: number[];
  timeUps: number;
  passes: number;
}

export const newStats = (now: number): GameStats => ({
  start: now,
  end: null,
  shown: now,
  thinking: [],
  timeUps: 0,
  passes: 0,
});

export function track(stats: GameStats, view: RoomView, events: readonly RoomEvent[], now: number): void {
  if (view.stage === 'finished') stats.end ??= now;
  const timeUp = events.some((event) => event.type === 'timeUp' && event.seat === view.seat);
  if (timeUp) stats.timeUps += 1;
  for (const event of events) {
    if (event.type === 'draw') stats.shown = now;
    if (timeUp || !('seat' in event) || event.seat !== view.seat) continue;
    if (event.type === 'pass') stats.passes += 1;
    if (event.type === 'pass' || (event.type === 'mark' && event.source !== 'wild')) {
      stats.thinking.push(now - stats.shown);
    }
  }
}

/** How a newcomer got to the first mark. Null when it did not happen in this visit. */
export interface FirstSteps {
  tutorial: { time: number; skipped: boolean } | null;
  /** Since the page was opened. */
  firstMark: number | null;
}

/** Times the first steps. The clock stands still while the phone shows something else. */
export class Visit implements FirstSteps {
  tutorial: FirstSteps['tutorial'] = null;
  firstMark: FirstSteps['firstMark'] = null;
  private tutorialStart = 0;
  private hidden = 0;
  private hiddenAt = 0;

  constructor() {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.hiddenAt = performance.now();
      else this.hidden += performance.now() - this.hiddenAt;
    });
  }

  startTutorial(): void {
    this.tutorialStart = this.now();
  }

  endTutorial(skipped: boolean): void {
    this.tutorial = { time: this.now() - this.tutorialStart, skipped };
  }

  marked(): void {
    this.firstMark ??= this.now();
  }

  private now(): number {
    return performance.now() - this.hidden;
  }
}

const seconds = (ms: number): string => (ms / 1000).toFixed(1);

function minutes(ms: number): string {
  const total = Math.round(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

const quantile = (values: readonly number[], share: number): number =>
  [...values].sort((a, b) => a - b)[Math.floor(share * (values.length - 1))] ?? 0;

export interface Report {
  view: RoomView;
  stats: GameStats;
  visit: FirstSteps;
  /** Games finished on this phone, this one included. */
  game: number;
  wantsMore: WantsMore | null;
  understood: Understood | null;
  screen: { width: number; height: number };
  userAgent: string;
  sound: boolean;
  /** Sounds that the phone was given. If the player heard none of them, the phone is what to look at. */
  played: number;
  vibration: boolean;
}

export function reportText(report: Report, t: Text): string {
  const { view, stats, visit, game, wantsMore, understood, screen, userAgent, sound, played, vibration } = report;
  const mine = view.standings.find(({ seat }) => seat === view.seat)!;
  const bots = (Object.keys(t.levels) as BotLevel[]).flatMap((level) => {
    const count = view.seats.filter((seat) => seat.kind === 'bot' && seat.level === level).length;
    return count > 0 ? [`${t.levels[level]} ${count}`] : [];
  });
  const phone = /iPhone|iPad/.exec(userAgent)?.[0] ?? (userAgent.includes('Android') ? 'Android' : '');
  // LINE opens links in a window of its own, which is not quite Safari or Chrome.
  const inLine = userAgent.includes(' Line/') ? ' (LINE)' : '';
  const times = [t.report.length(minutes((stats.end ?? stats.shown) - stats.start))];
  if (visit.tutorial) times.push(t.report.tutorial(minutes(visit.tutorial.time), visit.tutorial.skipped));
  if (visit.firstMark !== null && game === 1) times.push(t.report.firstMark(minutes(visit.firstMark)));
  return [
    `${BRAND.name} ${t.report.game(__VERSION__, game)}`,
    t.report.table(bots.join(', ')),
    t.report.result(mine.rank, view.seats.length, formatPoints(mine.total), mine.fullCards, mine.bestCombo),
    times.join(', '),
    t.report.thinking(
      seconds(quantile(stats.thinking, 0.5)),
      seconds(quantile(stats.thinking, 0.9)),
      stats.timeUps,
      stats.passes,
    ),
    t.report.answers(
      wantsMore ? t.feedback.wantsMore[wantsMore] : '-',
      understood ? t.feedback.understood[understood] : '-',
    ),
    t.report.device(`${screen.width}×${screen.height}`, phone + inLine).trim(),
    t.report.feel(sound, played, vibration),
  ].join('\n');
}
