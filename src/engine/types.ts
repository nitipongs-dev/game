import type { Card } from './cards.ts';
import type { GameConfig, LineIcon } from './config.ts';

export type Phase = 'pick' | 'draw' | 'roundEnd' | 'finished';

/** What a seat still has to do in the current draw. */
export type SeatStatus = 'choosing' | 'wild' | 'done';

export interface ScoreSheet {
  lines: number;
  fullCards: number;
  gems: number;
  /** Points above the basic line value, earned by closing several lines in one draw. */
  comboPoints: number;
  /** Most lines closed in a single draw. */
  bestCombo: number;
  /** All points earned in each round, in order. */
  rounds: number[];
}

export interface PlayerState {
  readonly seat: number;
  /** The starting cards, until the player keeps one back. */
  hand: Card[];
  cards: Card[];
  /** The card kept back. It replaces the first card the player fills. */
  held: Card | null;
  dealt: number;
  /** ±1 tokens. */
  tokens: number;
  pendingWilds: number;
  /** Lines closed so far in the current draw. */
  combo: number;
  status: SeatStatus;
  readonly score: ScoreSheet;
}

export interface GameState {
  readonly config: GameConfig;
  phase: Phase;
  /** Counts from 0. */
  round: number;
  /** 0 before the first draw of a round, then 1 up to `drawsPerRound`. */
  drawInRound: number;
  current: number | null;
  /** Numbers drawn in this round, including the current one. */
  drawn: number[];
  readonly players: PlayerState[];
  /** Rank of every seat at the end of each finished round. */
  readonly roundRanks: number[][];
  /** For the server only. Nothing in here may reach a player or a bot during the game. */
  readonly secret: { readonly seed: string; deck: number[] };
}

export type MarkSource = 'number' | 'shift' | 'wild';

export type GameEvent =
  | { type: 'mark'; seat: number; slot: number; cell: number; source: MarkSource }
  /** `points` is the line itself. A gem line earns the gem value on top. */
  | { type: 'line'; seat: number; slot: number; line: number; combo: number; points: number; icon: LineIcon }
  | { type: 'fullCard'; seat: number; slot: number; points: number; nextCardId: string }
  | { type: 'freeToken'; seat: number }
  | { type: 'pass'; seat: number };

export type ActionError = 'wrong-phase' | 'unknown-seat' | 'already-done' | 'illegal-move';

export type ActionResult = { ok: true; events: GameEvent[] } | { ok: false; error: ActionError };

export interface MoveOption {
  slot: number;
  cell: number;
  /** 1 when the move spends a ±1 token. */
  tokens: 0 | 1;
}
