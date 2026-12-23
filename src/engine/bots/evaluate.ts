import { isFull, isLineClosed, isMarked, LINES, LINES_THROUGH, markedCount, markedInLine, withMark } from '../cards.ts';
import type { Card } from '../cards.ts';
import type { GameConfig, LineIcon } from '../config.ts';
import type { MoveOption } from '../types.ts';
import type { BoardView } from '../view.ts';

/*
 * How a bot values a move: the points it earns now, plus how much closer it brings the next lines.
 * The weights are in points and were tuned with tools/sim.ts.
 */

/** What an icon is worth while its line is still open. Gems use their real value. */
const ICON_PROMISE: Record<Exclude<LineIcon, 'gem'>, number> = { wild: 22, shift: 7, none: 0 };
/** What an icon is worth at the moment it is collected. */
const ICON_NOW: Record<Exclude<LineIcon, 'gem'>, number> = { wild: 24, shift: 7, none: 0 };
/** Share of a line's value to count when it has 0, 1 or 2 marks. */
const LINE_PROGRESS = [0.1, 0.3, 0.62] as const;
const FULL_CARD_PROMISE = 0.75;
const NEW_CARD_VALUE = 18;
const TOKEN_COST = 9;

/** Counting the balls that are left. Everyone can see these numbers; only Hard uses them. */
export interface Outlook {
  ballsLeft: readonly number[];
  ballsInBag: number;
  drawsLeft: number;
  /** Rough chance of still using a number after this round. */
  later: number;
}

export function outlookFor(view: BoardView, config: GameConfig): Outlook {
  return {
    ballsLeft: view.ballsLeft,
    ballsInBag: view.ballsLeft.reduce((sum, count) => sum + count, 0),
    drawsLeft: config.drawsPerRound - view.drawInRound,
    later: view.round + 1 < config.rounds ? 0.45 : 0.12,
  };
}

/** Chance that at least one of `copies` balls is among the next `draws` out of `balls`. */
export function chanceDrawn(copies: number, balls: number, draws: number): number {
  if (copies <= 0 || draws <= 0) return 0;
  let missed = 1;
  for (let i = 0; i < copies; i++) missed *= Math.max(0, balls - draws - i) / (balls - i);
  return 1 - missed;
}

function linePromise(card: Card, marked: number, line: number, config: GameConfig, outlook: Outlook | null): number {
  const count = markedInLine(marked, line);
  if (count === 3) return 0;
  const icon = card.icons[line];
  const value = config.points.line + (icon === 'gem' ? config.points.gem : ICON_PROMISE[icon]);
  if (count < 2 || !outlook) return value * LINE_PROGRESS[count];
  const open = LINES[line].find((cell) => !isMarked(marked, cell))!;
  const soon = chanceDrawn(outlook.ballsLeft[card.numbers[open]], outlook.ballsInBag, outlook.drawsLeft);
  return value * (0.25 + 0.75 * (soon + (1 - soon) * outlook.later));
}

function cardPromise(card: Card, marked: number, config: GameConfig, outlook: Outlook | null): number {
  let promise = config.points.fullCard * FULL_CARD_PROMISE * (markedCount(marked) / 9) ** 3;
  for (let line = 0; line < LINES.length; line++) promise += linePromise(card, marked, line, config, outlook);
  return promise;
}

export function moveValue(view: BoardView, move: MoveOption, config: GameConfig, outlook: Outlook | null): number {
  const card = view.cards[move.slot];
  const marked = withMark(card.marked, move.cell);
  let value = -TOKEN_COST * move.tokens;
  let nth = view.combo;
  for (const line of LINES_THROUGH[move.cell]) {
    if (!isLineClosed(marked, line)) continue;
    nth += 1;
    value += config.points.line * nth;
    const icon = card.icons[line];
    if (icon === 'gem') value += config.points.gem;
    else if (icon !== 'shift' || view.tokens < config.maxTokens) value += ICON_NOW[icon];
  }
  value -= cardPromise(card, card.marked, config, outlook);
  value += isFull(marked) ? config.points.fullCard + NEW_CARD_VALUE : cardPromise(card, marked, config, outlook);
  return value;
}
