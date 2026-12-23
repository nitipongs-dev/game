import { CONFIG } from '../engine/index.ts';
import type { RoomEvent } from '../room/core.ts';

/** The word that pops up on a card. */
export interface Shout {
  slot: number;
  word: 'BINGO!' | 'RUSH!' | 'YO!';
  /** Lines closed with this number so far. */
  combo: number;
  /** Points of this mark alone. */
  points: number;
  /** Lines that this mark closed. */
  lines: number[];
}

/** What one player has done with the current number. */
export interface Turn {
  points: number;
  /** What the latest mark achieved. A full time-out can bring several marks at once. */
  shouts: Shout[];
  /** Grows with every new shout, so that the same word can pop up twice in a row. */
  beat: number;
  /** Why the turn ended without a normal move. */
  note: 'pass' | 'free' | 'full' | 'timeUp' | null;
}

export const NEW_TURN: Turn = { points: 0, shouts: [], beat: 0, note: null };

/** Points that one event is worth, bonus included. */
export function pointsOf(event: RoomEvent): number {
  if (event.type === 'fullCard') return event.points;
  if (event.type === 'line') return event.points + (event.icon === 'gem' ? CONFIG.points.gem : 0);
  return 0;
}

/** `tokens` is how many ±1 the player had before these events. */
export function nextTurn(turn: Turn, events: readonly RoomEvent[], seat: number, tokens: number): Turn {
  let { points, note } = turn;
  let marks: Shout[] | null = null;
  for (const event of events) {
    if (event.type === 'draw') [points, note, marks] = [0, null, []];
    if (!('seat' in event) || event.seat !== seat) continue;
    points += pointsOf(event);
    if (event.type === 'pass') note = 'pass';
    if (event.type === 'timeUp') note = 'timeUp';
    if (event.type === 'freeToken') note = tokens < CONFIG.maxTokens ? 'free' : 'full';
    if (event.type === 'mark') (marks ??= []).push({ slot: event.slot, word: 'BINGO!', combo: 0, points: 0, lines: [] });
    const mark = marks?.at(-1);
    if (!mark) continue;
    mark.points += pointsOf(event);
    if (event.type === 'line') {
      mark.combo = event.combo;
      mark.lines.push(event.line);
      if (event.combo > 1) mark.word = 'RUSH!';
    }
    if (event.type === 'fullCard') mark.word = 'YO!';
  }
  // News about other players leaves the last shout alone.
  if (!marks) return { ...turn, points, note };
  return { points, note, shouts: marks.filter((mark) => mark.points > 0), beat: turn.beat + 1 };
}
