import type { GameConfig } from './config.ts';
import type { GameState, ScoreSheet } from './types.ts';

export const emptyScore = (): ScoreSheet => ({
  lines: 0,
  fullCards: 0,
  gems: 0,
  comboPoints: 0,
  bestCombo: 0,
  rounds: [],
});

function add(score: ScoreSheet, points: number): number {
  score.rounds[score.rounds.length - 1] += points;
  return points;
}

/** Scores the nth line closed in one draw: 10, 20, 30 and so on. */
export function scoreLine(score: ScoreSheet, nth: number, { points }: GameConfig): number {
  score.lines += 1;
  score.comboPoints += points.line * (nth - 1);
  score.bestCombo = Math.max(score.bestCombo, nth);
  return add(score, points.line * nth);
}

export function scoreGem(score: ScoreSheet, { points }: GameConfig): number {
  score.gems += 1;
  return add(score, points.gem);
}

export function scoreFullCard(score: ScoreSheet, { points }: GameConfig): number {
  score.fullCards += 1;
  return add(score, points.fullCard);
}

export const totalPoints = (score: ScoreSheet): number => score.rounds.reduce((sum, points) => sum + points, 0);

/** The Bonus column of the scoreboard: combo extras and gems. */
export const bonusPoints = (score: ScoreSheet, { points }: GameConfig): number =>
  score.comboPoints + score.gems * points.gem;

export interface Standing {
  seat: number;
  /** 1 is first. Players who are still level after every tie-break share a rank. */
  rank: number;
  total: number;
  /** Points per round, in order. */
  rounds: number[];
  lines: number;
  fullCards: number;
  bonus: number;
  bestCombo: number;
}

const TIE_BREAKS = ['total', 'fullCards', 'bestCombo', 'lines'] as const;

const compare = (a: Standing, b: Standing): number => {
  for (const key of TIE_BREAKS) if (a[key] !== b[key]) return b[key] - a[key];
  return 0;
};

/** The scoreboard, best player first. */
export function standings(state: GameState): Standing[] {
  const table = state.players.map(({ seat, score }) => ({
    seat,
    rank: 0,
    total: totalPoints(score),
    rounds: [...score.rounds],
    lines: score.lines,
    fullCards: score.fullCards,
    bonus: bonusPoints(score, state.config),
    bestCombo: score.bestCombo,
  }));
  table.sort((a, b) => compare(a, b) || a.seat - b.seat);
  table.forEach((row, i) => {
    row.rank = i > 0 && compare(table[i - 1], row) === 0 ? table[i - 1].rank : i + 1;
  });
  return table;
}
