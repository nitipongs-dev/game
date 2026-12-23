import type { CardKind, GameConfig, LineIcon } from './config.ts';
import { randomStream, shuffled } from './rng.ts';

export interface Card {
  readonly id: string;
  readonly kind: CardKind;
  /** Nine cells, left to right and top to bottom. The centre holds 0, the FREE cell. */
  readonly numbers: readonly number[];
  /** One icon per line, in the order of LINES. */
  readonly icons: readonly LineIcon[];
  /** Bit i is set when cell i is marked. */
  marked: number;
}

export const CELLS = 9;
export const CENTRE = 4;
const ALL_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;
const ALL_MARKED = 0b111111111;

/** Rows from top to bottom, then columns from left to right. */
export const LINES: readonly (readonly number[])[] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
];

const LINE_MASKS = LINES.map((cells) => cells.reduce((mask, cell) => mask | (1 << cell), 0));

/** The row and the column that pass through each cell. */
export const LINES_THROUGH: readonly (readonly number[])[] = Array.from({ length: CELLS }, (_, cell) =>
  LINES.flatMap((cells, line) => (cells.includes(cell) ? [line] : [])),
);

const BIT_COUNT = Array.from({ length: ALL_MARKED + 1 }, (_, mask) => {
  let count = 0;
  for (let rest = mask; rest; rest >>= 1) count += rest & 1;
  return count;
});

export const isMarked = (marked: number, cell: number): boolean => ((marked >> cell) & 1) === 1;
export const withMark = (marked: number, cell: number): number => marked | (1 << cell);
export const markedInLine = (marked: number, line: number): number => BIT_COUNT[marked & LINE_MASKS[line]];
export const isLineClosed = (marked: number, line: number): boolean =>
  (marked & LINE_MASKS[line]) === LINE_MASKS[line];
export const markedCount = (marked: number): number => BIT_COUNT[marked];
export const isFull = (marked: number): boolean => marked === ALL_MARKED;

/** The nth card a seat receives. It depends only on the seed, never on what anyone has played. */
export function createCard(seed: string, seat: number, index: number, config: GameConfig): Card {
  const cycle = Math.floor(index / config.supply.length);
  const kinds = shuffled(config.supply, randomStream(seed, `supply:${seat}:${cycle}`));
  const kind = kinds[index % config.supply.length];
  const random = randomStream(seed, `card:${seat}:${index}`);
  const numbers: number[] = shuffled(ALL_NUMBERS, random);
  numbers[CENTRE] = 0;
  return {
    id: `${seat}-${index}`,
    kind,
    numbers,
    icons: shuffled(config.icons[kind], random),
    marked: 1 << CENTRE,
  };
}

/** The order in which one round's balls leave the bag. Not every ball is drawn. */
export function createDeck(seed: string, round: number, config: GameConfig): number[] {
  const balls = ALL_NUMBERS.flatMap((n) => Array.from({ length: config.ballsPerNumber }, () => n));
  return shuffled(balls, randomStream(seed, `deck:${round}`));
}
