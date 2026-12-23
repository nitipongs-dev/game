import { createContext, use } from 'react';
import type { Cue } from './cues.ts';
import { Speaker } from './sound/speaker.ts';

/** What the player hears and feels, and the switches for it. */
export interface Feel {
  sound: boolean;
  vibration: boolean;
  change: (update: { sound?: boolean; vibration?: boolean }) => void;
  /** Plays and shakes, as far as the player wants it. */
  give: (cue: Cue | null) => void;
  speaker: Speaker;
}

export const FeelContext = createContext<Feel>({
  sound: false,
  vibration: false,
  change: () => {},
  give: () => {},
  speaker: new Speaker(),
});
export const useFeel = (): Feel => use(FeelContext);

/**
 * Safari has no way to shake an iPhone, but it gives a short tick when a finger taps a switch.
 * So on an iPhone the cells that close a line carry a hidden one: see `Tick`.
 */
export const canTick = (): boolean => 'switch' in HTMLInputElement.prototype && !('vibrate' in navigator);

/** An iPhone in silent mode plays no game sounds, and nothing on the screen would tell why. */
export const canBeSilenced = (): boolean => /iPhone/.test(navigator.userAgent);
