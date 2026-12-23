/**
 * Plays thousands of games and reports how long, how close and how lively they are.
 *
 *   npm run sim                                    2, 4 and 8 players, 5,000 games each
 *   npm run sim -- --players 4 --games 1000        a smaller run
 *   npm run sim -- --check                         fail when a result is over 5% away from the plan
 *                                                  (with fewer than 5,000 games, luck alone can do that)
 *   npm run sim -- --experiments                   also compare scoring models and rule changes
 *
 * The same command always prints the same numbers.
 */
import { availableParallelism } from 'node:os';
import { parseArgs } from 'node:util';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { CONFIG } from '../src/engine/index.ts';
import type { BotLevel, GameConfig } from '../src/engine/index.ts';
import { MODELS, simulateGame } from './simulate.ts';
import type { GameResult, Model, Scenario, SeatResult } from './simulate.ts';

interface Job {
  id: number;
  scenario: Scenario;
  from: number;
  to: number;
}

// ---------------------------------------------------------------- running

async function play(scenarios: Scenario[]): Promise<GameResult[][]> {
  const chunk = 250;
  const jobs: (Job & { target: number })[] = [];
  scenarios.forEach((scenario, target) => {
    for (let from = 0; from < scenario.games; from += chunk) {
      jobs.push({ id: jobs.length, target, scenario, from, to: Math.min(scenario.games, from + chunk) });
    }
  });
  const done: GameResult[][] = jobs.map(() => []);
  let next = 0;
  const workers = Array.from({ length: Math.min(jobs.length, availableParallelism()) }, () => {
    const worker = new Worker(new URL(import.meta.url));
    return new Promise<void>((resolve, reject) => {
      const giveWork = () => {
        if (next < jobs.length) worker.postMessage(jobs[next++]);
        else void worker.terminate().then(() => resolve());
      };
      worker.on('error', reject);
      worker.on('message', ({ id, results }: { id: number; results: GameResult[] }) => {
        done[id] = results;
        giveWork();
      });
      giveWork();
    });
  });
  await Promise.all(workers);
  return scenarios.map((_, target) => jobs.flatMap((job) => (job.target === target ? done[job.id] : [])));
}

// ---------------------------------------------------------------- measuring

const mean = (values: number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length;
const percent = (values: boolean[]): number => 100 * mean(values.map(Number));
const percentile = (values: number[], share: number): number =>
  [...values].sort((a, b) => a - b)[Math.floor(share * (values.length - 1))];

const finals = (game: GameResult, model: Model = 'ladder'): number[] => game.seats.map(({ after }) => after[model].at(-1)!);

/** How often the sole leader after the second-to-last round still wins. */
function leaderWins(games: GameResult[], model: Model = 'ladder', lastRoundTimes = 1): number {
  const outcomes: boolean[] = [];
  for (const { seats } of games) {
    const before = seats.map(({ after }) => after[model].at(-2)!);
    const last = seats.map(({ after }, i) => before[i] + lastRoundTimes * (after[model].at(-1)! - before[i]));
    const best = Math.max(...before);
    if (before.filter((total) => total === best).length > 1) continue;
    outcomes.push(last[before.indexOf(best)] === Math.max(...last));
  }
  return percent(outcomes);
}

function measure(games: GameResult[], model: Model = 'ladder') {
  const sorted = games.map((game) => finals(game, model).sort((a, b) => b - a));
  const seats = games.flatMap((game) => game.seats);
  const perSeat = (value: (seat: SeatResult) => number): number => mean(seats.map(value));
  const draws = seats[0].after.ladder.length * CONFIG.drawsPerRound;
  const minutes = games.map((game) => game.minutes);
  return {
    minutes: mean(minutes),
    minutesP10: percentile(minutes, 0.1),
    minutesP90: percentile(minutes, 0.9),
    minutesP99: percentile(minutes, 0.99),
    lastOfFirst: 100 * mean(sorted.map((totals) => totals.at(-1)! / totals[0])),
    gap: 100 * mean(sorted.map(([first, second]) => (first - second) / first)),
    leadChanges: mean(games.map((game) => game.leadChanges)),
    leaderWins: leaderWins(games, model),
    bigCombo: percent(games.map((game) => game.bestCombo >= 6)),
    ties: percent(sorted.map(([first, second]) => first === second)),
    tiesLeft: percent(games.map(stillTied)),
    score: perSeat(({ after }) => after[model].at(-1)!),
    lines: perSeat((seat) => seat.lines),
    fullCards: perSeat((seat) => seat.fullCards),
    gems: perSeat((seat) => seat.gems),
    comboPoints: perSeat((seat) => seat.comboPoints),
    wilds: perSeat((seat) => seat.wilds),
    tokensSpent: perSeat((seat) => seat.tokensSpent),
    deadDraws: (100 * perSeat((seat) => seat.deadDraws)) / draws,
    options: perSeat((seat) => seat.options) / draws,
    x2: perSeat((seat) => seat.combos.x2),
    x3: perSeat((seat) => seat.combos.x3),
    firstLineDraw: perSeat((seat) => seat.firstLineDraw),
    longestDrySpell: perSeat((seat) => seat.longestDrySpell),
  };
}

/** Whether first place is still shared after every tie-break of the real game. */
function stillTied(game: GameResult): boolean {
  const keys = game.seats.map(({ after, fullCards, bestCombo, lines }) =>
    [after.ladder.at(-1)!, fullCards, bestCombo, lines].map((value) => String(value).padStart(6, '0')).join(' '),
  );
  keys.sort();
  return keys.at(-1) === keys.at(-2);
}

/** Average chance of winning for one seat of each level. Shared first places are split. */
function winShare(games: GameResult[], levels: BotLevel[], model: Model = 'ladder'): Record<BotLevel, number> {
  const wins: Record<BotLevel, number> = { easy: 0, normal: 0, hard: 0 };
  for (const game of games) {
    const totals = finals(game, model);
    const best = Math.max(...totals);
    const winners = totals.flatMap((total, seat) => (total === best ? [seat] : []));
    for (const seat of winners) wins[levels[seat]] += 1 / winners.length;
  }
  for (const level of Object.keys(wins) as BotLevel[]) {
    wins[level] *= 100 / games.length / Math.max(1, levels.filter((other) => other === level).length);
  }
  return wins;
}

// ---------------------------------------------------------------- reporting

const show = (value: number, digits = 1): string =>
  value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });

function table(headers: string[], rows: string[][]): void {
  const widths = headers.map((header, i) => Math.max(header.length, ...rows.map((row) => row[i].length)));
  const line = (cells: string[]) => `| ${cells.map((cell, i) => cell.padEnd(widths[i])).join(' | ')} |`;
  console.log([line(headers), line(widths.map((width) => '-'.repeat(width))), ...rows.map(line)].join('\n'));
}

function heading(text: string): void {
  console.log(`\n### ${text}\n`);
}

/** Section 11 of the approved plan. */
const PLAN = {
  tables: {
    2: { minutes: 8.8, lastOfFirst: 93, gap: 7.3, leadChanges: 6.7, leaderWins: 63, bigCombo: 40 },
    4: { minutes: 10.4, lastOfFirst: 87, gap: 5.0, leadChanges: 11.7, leaderWins: 43, bigCombo: 62 },
    8: { minutes: 12.0, lastOfFirst: 82, gap: 4.0, leadChanges: 15.4, leaderWins: 33, bigCombo: 86 },
  } as Record<number, Record<string, number>>,
  beginners: { 2: 11.1, 4: 12.7, 8: 14.1 } as Record<number, number>,
  experts: { 2: 6.9, 4: 8.1, 8: 9.4 } as Record<number, number>,
  seat: { score: 1419, lines: 39.2, fullCards: 6.0, x2: 10.1, options: 4.1, deadDraws: 2.4, longestDrySpell: 4.6 },
  winShare: { easy: 12.1, hard: 42.1 },
};

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      players: { type: 'string', default: '2,4,8' },
      games: { type: 'string', default: '5000' },
      check: { type: 'boolean', default: false },
      experiments: { type: 'boolean', default: false },
    },
  });
  const players = values.players.split(',').map(Number);
  const games = Number(values.games);
  const same = (level: BotLevel, count: number): BotLevel[] => Array.from({ length: count }, () => level);
  const checks: { name: string; actual: number; planned: number }[] = [];

  const typical = (await play(players.map((n) => ({ seats: same('normal', n), games })))).map((g) => measure(g));
  heading(`Typical players (Normal level, ${games.toLocaleString('en-US')} games per column)`);
  type Measured = (typeof typical)[number];
  const rows: [string, (m: Measured) => string][] = [
    ['Average minutes (middle 80% of games)', (m) => `${show(m.minutes)} (${show(m.minutesP10)}-${show(m.minutesP90)})`],
    ['Last place as % of first', (m) => show(m.lastOfFirst, 0)],
    ['Second place behind first, %', (m) => show(m.gap)],
    ['Lead changes per game', (m) => show(m.leadChanges)],
    ['Leader after round 2 wins, %', (m) => show(m.leaderWins, 0)],
    ['Games with a combo of 6 or more, %', (m) => show(m.bigCombo, 0)],
    ['First place tied, % (after tie-breaks)', (m) => `${show(m.ties)} (${show(m.tiesLeft)})`],
  ];
  table(['', ...players.map((n) => `${n} players`)], rows.map(([name, cell]) => [name, ...typical.map(cell)]));
  players.forEach((n, i) => {
    for (const [key, planned] of Object.entries(PLAN.tables[n] ?? {})) {
      checks.push({ name: `${n} players: ${key}`, actual: typical[i][key as keyof Measured], planned });
    }
  });

  const one = typical[Math.floor(typical.length / 2)];
  heading('One player, one game');
  table(
    ['Score', 'Lines', 'Full cards', 'Gems', 'Wilds', '±1 used', 'Combos ×2+', 'Combos ×3+'],
    [[show(one.score, 0), ...[one.lines, one.fullCards, one.gems, one.wilds, one.tokensSpent, one.x2, one.x3].map((v) => show(v))]],
  );
  console.log();
  const share = (points: number): string => `${show((100 * points) / one.score, 0)}%`;
  table(
    ['Points from lines', 'combos', 'full cards', 'gems', 'Choices per draw', 'Draws without a move', 'First line at draw', 'Longest dry spell'],
    [
      [
        share(one.lines * CONFIG.points.line),
        share(one.comboPoints),
        share(one.fullCards * CONFIG.points.fullCard),
        share(one.gems * CONFIG.points.gem),
        show(one.options),
        `${show(one.deadDraws)}%`,
        show(one.firstLineDraw),
        show(one.longestDrySpell),
      ],
    ],
  );
  for (const [key, planned] of Object.entries(PLAN.seat)) {
    checks.push({ name: `per player: ${key}`, actual: one[key as keyof Measured], planned });
  }

  const some = Math.ceil(games / 3);
  const paces = await play([
    ...players.map((n) => ({ seats: same('easy', n), games: some, pace: 1.5 })),
    ...players.map((n) => ({ seats: same('hard', n), games: some, pace: 0.7 })),
    { seats: same('normal', 4), games: some, people: 1 },
  ]);
  const minutes = paces.map((g) => measure(g).minutes);
  heading('Average minutes for other groups');
  table(
    ['', ...players.map((n) => `${n} players`)],
    [
      ['Beginners who think 1.5 times as long', ...players.map((_, i) => show(minutes[i]))],
      ['Experts who think 30% faster', ...players.map((_, i) => show(minutes[players.length + i]))],
    ],
  );
  console.log(`\nSolo against 3 bots: ${show(minutes.at(-1)!)} minutes.`);
  players.forEach((n, i) => {
    if (n in PLAN.beginners) checks.push({ name: `${n} beginners: minutes`, actual: minutes[i], planned: PLAN.beginners[n] });
    if (n in PLAN.experts) {
      checks.push({ name: `${n} experts: minutes`, actual: minutes[players.length + i], planned: PLAN.experts[n] });
    }
  });

  const mixed: BotLevel[][] = [
    ['easy', 'normal', 'normal', 'normal'],
    ['hard', 'normal', 'normal', 'normal'],
    ['easy', 'normal', 'normal', 'hard'],
  ];
  const mixedGames = await play(mixed.map((seats) => ({ seats, games })));
  const shares = mixedGames.map((g, i) => winShare(g, mixed[i]));
  heading('Chance of winning at a table of four, % per seat');
  const cell = (levels: BotLevel[], shareOf: Record<BotLevel, number>, level: BotLevel): string =>
    levels.includes(level) ? show(shareOf[level]) : '';
  table(
    ['Table', 'Easy', 'Normal', 'Hard'],
    mixed.map((levels, i) => [
      levels.join(', '),
      cell(levels, shares[i], 'easy'),
      cell(levels, shares[i], 'normal'),
      cell(levels, shares[i], 'hard'),
    ]),
  );
  checks.push({ name: 'Easy against 3 Normal: win %', actual: shares[0].easy, planned: PLAN.winShare.easy });
  checks.push({ name: 'Hard against 3 Normal: win %', actual: shares[1].hard, planned: PLAN.winShare.hard });

  if (values.experiments) await experiments(games, mixedGames[2], mixed[2]);

  if (values.check) {
    heading('Check against the plan (allowed difference 5%)');
    const difference = ({ actual, planned }: (typeof checks)[number]): number => (100 * (actual - planned)) / planned;
    const failed = checks.filter((check) => Math.abs(difference(check)) > 5);
    table(
      ['Result', 'Measure', 'Now', 'Plan', 'Difference'],
      checks.map((check) => [
        failed.includes(check) ? 'FAIL' : 'ok',
        check.name,
        show(check.actual, 2),
        show(check.planned),
        `${show(difference(check))}%`,
      ]),
    );
    console.log(`\n${checks.length - failed.length} of ${checks.length} within 5%.`);
    if (failed.length > 0) process.exitCode = 1;
  }
}

async function experiments(games: number, mixedGames: GameResult[], mixedLevels: BotLevel[]): Promise<void> {
  const variants: [name: string, players: number, change: Partial<GameConfig>][] = [
    ['The game as planned', 4, {}],
    ['No ±1 tokens', 4, { startTokens: 0, maxTokens: 0 }],
    ['2 cards in play', 4, { cardsInPlay: 2 }],
    ['4 cards in play', 4, { cardsInPlay: 4 }],
    ['2 rounds', 4, { rounds: 2 }],
    ['4 rounds', 4, { rounds: 4 }],
    ['4 rounds', 2, { rounds: 4 }],
  ];
  const results = await play(
    variants.map(([, players, change]) => ({
      seats: Array.from({ length: players }, (): BotLevel => 'normal'),
      games,
      config: { ...CONFIG, ...change },
    })),
  );

  heading('Scoring models on the same moves');
  table(
    ['', ...MODELS],
    [
      ['First place tied, %', ...MODELS.map((model) => show(measure(results[0], model).ties))],
      ['Last place as % of first', ...MODELS.map((model) => show(measure(results[0], model).lastOfFirst, 0))],
      ['Leader after round 2 wins, %', ...MODELS.map((model) => show(leaderWins(results[0], model), 0))],
      ...(['easy', 'normal', 'hard'] as const).map((level) => [
        `Win % of ${level} (easy, 2 normal, hard)`,
        ...MODELS.map((model) => show(winShare(mixedGames, mixedLevels, model)[level])),
      ]),
    ],
  );

  heading('Rule changes with Normal players');
  table(
    ['', 'Players', 'Minutes', 'Draws without a move, %', 'Choices per draw', 'First line at draw', 'Leader before last round wins, %'],
    [
      ...variants.map(([name, players], i) => {
        const m = measure(results[i]);
        return [name, String(players), show(m.minutes), show(m.deadDraws), show(m.options), show(m.firstLineDraw), show(m.leaderWins, 0)];
      }),
      ['Last round counts double', '4', '', '', '', '', show(leaderWins(results[0], 'ladder', 2), 0)],
    ],
  );
}

// ---------------------------------------------------------------- start

if (isMainThread) await main();
else {
  parentPort!.on('message', ({ id, scenario, from, to }: Job) => {
    const results = Array.from({ length: to - from }, (_, i) => simulateGame(from + i, scenario));
    parentPort!.postMessage({ id, results });
  });
}
