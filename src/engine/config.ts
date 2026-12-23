/** Every number that shapes the game lives in this file, so balancing is a one-file change. */

export type LineIcon = 'wild' | 'shift' | 'gem' | 'none';
export type CardKind = 'chain' | 'treasure';

export interface GameConfig {
  readonly minSeats: number;
  readonly maxSeats: number;
  readonly rounds: number;
  readonly drawsPerRound: number;
  /** How many balls of each number 1-9 go into the bag of every round. */
  readonly ballsPerNumber: number;
  readonly cardsInPlay: number;
  readonly startTokens: number;
  readonly maxTokens: number;
  readonly points: {
    /** The nth line closed in one draw is worth n times this. */
    readonly line: number;
    readonly gem: number;
    readonly fullCard: number;
  };
  /** Icons that are shuffled over the six lines of each kind of card. */
  readonly icons: Readonly<Record<CardKind, readonly LineIcon[]>>;
  /** Kinds dealt to each player in a shuffled order. The list repeats when it runs out. */
  readonly supply: readonly CardKind[];
}

export const CONFIG: GameConfig = {
  minSeats: 2,
  maxSeats: 8,
  rounds: 3,
  drawsPerRound: 16,
  ballsPerNumber: 2,
  cardsInPlay: 3,
  startTokens: 1,
  maxTokens: 3,
  points: { line: 10, gem: 30, fullCard: 50 },
  icons: {
    chain: ['wild', 'wild', 'shift', 'gem', 'none', 'none'],
    treasure: ['wild', 'shift', 'gem', 'gem', 'gem', 'none'],
  },
  supply: ['chain', 'chain', 'treasure', 'treasure'],
};

/** Seconds. The rules never read these: they belong to the room clock and the simulator. */
export const TIMERS = {
  gameStart: 3,
  pick: 20,
  reveal: 1.5,
  mark: 12,
  perWild: 5,
  maxPerDraw: 20,
  /** Pause after a draw whose best combo is below 2, exactly 2, or 3 and more. */
  celebrate: { plain: 1, combo: 1.8, bigCombo: 2.5 },
  roundBreak: 10,
  botThink: { min: 1.5, max: 4 },
} as const;
