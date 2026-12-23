import {
  boardFor,
  chooseHeld,
  CONFIG,
  createGame,
  endRound,
  holdCard,
  moveOptions,
  nextDraw,
  playDraw,
  startRound,
  TIMERS,
} from '../src/engine/index.ts';
import type { BotLevel, GameConfig, Noise } from '../src/engine/index.ts';

/*
 * Plays whole games with the real engine and bots, and estimates how long people would take.
 * Thinking times are an assumption until the Phase 2 playtest gives real ones.
 */

export interface Scenario {
  seats: BotLevel[];
  games: number;
  /** Multiplies every thinking time. 1.5 is a slow beginner, 0.7 a quick expert. */
  pace?: number;
  /** Seats that think like people. The others are bots that never hold the table up. */
  people?: number;
  config?: GameConfig;
}

/** The three scoring models compared in docs/BALANCE.md. The game uses `ladder`. */
export type Model = 'flat' | 'ladder' | 'multiplier';
export const MODELS: readonly Model[] = ['flat', 'ladder', 'multiplier'];

export interface SeatResult {
  /** Running total after each round, for each scoring model. */
  after: Record<Model, number[]>;
  lines: number;
  fullCards: number;
  gems: number;
  comboPoints: number;
  bestCombo: number;
  wilds: number;
  tokensSpent: number;
  /** Draws without any legal move. */
  deadDraws: number;
  options: number;
  /** How many draws closed at least 2, 3 and 6 lines. */
  combos: { x2: number; x3: number; x6: number };
  firstLineDraw: number;
  longestDrySpell: number;
}

export interface GameResult {
  minutes: number;
  leadChanges: number;
  bestCombo: number;
  seats: SeatResult[];
}

function noiseFrom(seed: number): Noise {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

/** A thinking time in seconds: usually near the median, now and then much longer. */
function thinkingTime(noise: Noise, median: number, spread: number): number {
  const normal = Math.sqrt(-2 * Math.log(1 - noise())) * Math.cos(2 * Math.PI * noise());
  return median * Math.exp(spread * normal);
}

function modelPoints({ points }: GameConfig, lines: number, gems: number, fullCards: number): Record<Model, number> {
  const extras = gems * points.gem + fullCards * points.fullCard;
  const flat = lines * points.line + extras;
  return {
    flat,
    ladder: (points.line * lines * (lines + 1)) / 2 + extras,
    multiplier: flat * Math.max(1, lines),
  };
}

export function simulateGame(gameNumber: number, scenario: Scenario): GameResult {
  const { seats: levels, pace = 1, people = levels.length, config = CONFIG } = scenario;
  const noise = noiseFrom(gameNumber * 7919 + 3);
  const state = createGame(`simulation-${gameNumber}`, levels.length, config);
  levels.forEach((_, seat) => holdCard(state, seat, chooseHeld(boardFor(state, seat), noise)));

  const seats = levels.map(
    (): SeatResult => ({
      after: { flat: [], ladder: [], multiplier: [] },
      lines: 0,
      fullCards: 0,
      gems: 0,
      comboPoints: 0,
      bestCombo: 0,
      wilds: 0,
      tokensSpent: 0,
      deadDraws: 0,
      options: 0,
      combos: { x2: 0, x3: 0, x6: 0 },
      firstLineDraw: 0,
      longestDrySpell: 0,
    }),
  );
  const totals = levels.map(() => ({ flat: 0, ladder: 0, multiplier: 0 }));
  const drySpells = levels.map(() => 0);
  let leader = -1;
  let leadChanges = 0;
  let bestCombo = 0;
  let drawNumber = 0;

  let slowestPick = 0;
  for (let i = 0; i < people; i++) slowestPick = Math.max(slowestPick, pace * thinkingTime(noise, 8, 0.4));
  let seconds = TIMERS.gameStart + Math.min(TIMERS.pick, slowestPick);

  while (state.phase !== 'finished') {
    if (state.phase === 'roundEnd') seconds += TIMERS.roundBreak;
    startRound(state);
    for (let draw = 0; draw < config.drawsPerRound; draw++) {
      drawNumber += 1;
      nextDraw(state);
      let slowest = 0;
      let bestThisDraw = 0;
      levels.forEach((level, seat) => {
        const result = seats[seat];
        const options = moveOptions(state, state.players[seat]).length;
        result.options += options;
        if (options === 0) result.deadDraws += 1;

        let lines = 0;
        let gems = 0;
        let fullCards = 0;
        let wilds = 0;
        for (const event of playDraw(state, seat, level, noise)) {
          if (event.type === 'line') {
            lines += 1;
            if (event.icon === 'gem') gems += 1;
          } else if (event.type === 'fullCard') fullCards += 1;
          else if (event.type === 'mark') {
            if (event.source === 'wild') wilds += 1;
            if (event.source === 'shift') result.tokensSpent += 1;
          }
        }
        result.wilds += wilds;
        if (lines >= 2) result.combos.x2 += 1;
        if (lines >= 3) result.combos.x3 += 1;
        if (lines >= 6) result.combos.x6 += 1;
        if (lines > 0) {
          result.firstLineDraw ||= drawNumber;
          drySpells[seat] = 0;
        } else if (result.firstLineDraw) {
          drySpells[seat] += 1;
          result.longestDrySpell = Math.max(result.longestDrySpell, drySpells[seat]);
        }
        const earned = modelPoints(config, lines, gems, fullCards);
        for (const model of MODELS) totals[seat][model] += earned[model];
        bestThisDraw = Math.max(bestThisDraw, lines);

        if (seat < people) {
          let thinking = Math.min(
            TIMERS.mark,
            pace * thinkingTime(noise, 2.2 + 0.7 * Math.min(5, Math.max(1, options)), 0.5),
          );
          for (let i = 0; i < wilds; i++) thinking += Math.min(TIMERS.perWild, pace * thinkingTime(noise, 2.5, 0.4));
          slowest = Math.max(slowest, Math.min(TIMERS.maxPerDraw, thinking));
        } else {
          slowest = Math.max(slowest, TIMERS.botThink.min);
        }
      });
      bestCombo = Math.max(bestCombo, bestThisDraw);
      const { plain, combo, bigCombo } = TIMERS.celebrate;
      seconds += TIMERS.reveal + slowest + (bestThisDraw >= 3 ? bigCombo : bestThisDraw >= 2 ? combo : plain);

      const best = Math.max(...totals.map(({ ladder }) => ladder));
      const leaders = totals.flatMap(({ ladder }, seat) => (ladder === best ? [seat] : []));
      if (leaders.length === 1) {
        if (leader >= 0 && leaders[0] !== leader) leadChanges += 1;
        leader = leaders[0];
      }
    }
    endRound(state);
    for (const model of MODELS) totals.forEach((total, seat) => seats[seat].after[model].push(total[model]));
  }

  state.players.forEach(({ score }, seat) => {
    const { lines, fullCards, gems, comboPoints } = score;
    Object.assign(seats[seat], { lines, fullCards, gems, comboPoints, bestCombo: score.bestCombo });
  });
  return { minutes: seconds / 60, leadChanges, bestCombo, seats };
}
