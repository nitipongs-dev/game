import type { RoomEvent, RoomView, Stage } from '../room/core.ts';
import type { Sound } from './sound/car.ts';
import { NEW_TURN, nextTurn } from './turn.ts';

/** What the phone plays, and how it shakes. */
export interface Cue {
  sound: Sound;
  /** Milliseconds of shaking and of rest, in turns. Phones without a motor ignore it. */
  buzz: number[];
}

/** From this many seconds on, the clock can be heard. */
export const HURRY = 4;

const BINGO = [80];
const YO = [400];
const WIN = [100, 60, 100, 60, 100, 60, 500];
/** One beat for every line of the combo. After five nobody can count them any more. */
const rush = (combo: number): number[] => Array.from({ length: Math.min(combo, 5) * 2 - 1 }, (_, i) => (i % 2 === 0 ? 60 : 50));

const quiet = (sound: Sound): Cue => ({ sound, buzz: [] });

/** What a player's own move brings. When several things happen at once, only the biggest is heard. */
export function moveCue(events: readonly RoomEvent[], seat: number): Cue | null {
  const { shouts } = nextTurn(NEW_TURN, events, seat, 0);
  if (shouts.some(({ word }) => word === 'YO!')) return { sound: { name: 'yo' }, buzz: YO };
  if (shouts.length > 0) {
    const [first] = shouts;
    const to = shouts.at(-1)!.combo;
    // A time-out can close many lines at once. Three gears are enough to hear it, and end in time.
    const from = Math.max(first.combo - first.lines.length + 1, to - 2);
    return { sound: { name: 'gears', from, to }, buzz: to > 1 ? rush(to) : BINGO };
  }
  const own = events.filter((event) => 'seat' in event && event.seat === seat);
  if (own.some(({ type }) => type === 'timeUp')) return quiet({ name: 'stall' });
  if (own.some(({ type }) => type === 'mark' || type === 'pass')) return quiet({ name: 'shift' });
  return null;
}

/** What one player hears and feels when the room moves on. `before` is the stage the room was in. */
export function roomCue(view: RoomView, events: readonly RoomEvent[], before: Stage): Cue | null {
  if (view.stage !== before) {
    if (view.stage === 'countdown') return quiet({ name: 'lights' });
    if (view.stage === 'finished') {
      return { sound: { name: 'finish' }, buzz: view.awards!.champion.includes(view.seat) ? WIN : [] };
    }
  }
  const move = moveCue(events, view.seat);
  if (move) return move;
  if (!events.some(({ type }) => type === 'draw')) return null;
  return quiet(view.drawInRound === 1 ? { name: 'launch' } : { name: 'flyby', car: view.draw });
}
