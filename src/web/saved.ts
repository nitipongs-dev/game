import { useState } from 'react';
import type { BotSeat } from '../room/adapters/local.ts';
import { guessLang } from './text/index.ts';
import type { Lang } from './text/index.ts';

/** What the phone remembers between visits. */
export interface Saved {
  lang: Lang;
  bots: BotSeat[];
  /** The player has finished or skipped the tutorial. */
  learned: boolean;
  /** Finished games. */
  games: number;
  /** The player has said whether the game may be heard. Until then it keeps silent. */
  asked: boolean;
  sound: boolean;
  vibration: boolean;
}

const KEY = 'game';
const PERSONAS = 7;
const LEVELS = ['easy', 'normal', 'hard'];

const isBot = (bot: Partial<BotSeat>): bot is BotSeat =>
  bot?.kind === 'bot' && LEVELS.includes(bot.level!) && Number.isInteger(bot.persona) && bot.persona! >= 0 && bot.persona! < PERSONAS;

const newcomer = (): Saved => ({
  lang: guessLang(),
  bots: [0, 1, 2].map((persona) => ({ kind: 'bot', level: 'easy', persona })),
  learned: false,
  games: 0,
  asked: false,
  sound: true,
  vibration: true,
});

/** Reads the saved settings. Anything missing or damaged falls back to what a newcomer gets. */
export function load(): Saved {
  const saved = newcomer();
  try {
    const found = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Saved>;
    if (found.lang === 'th' || found.lang === 'en') saved.lang = found.lang;
    if (Array.isArray(found.bots) && found.bots.length > 0 && found.bots.length <= PERSONAS && found.bots.every(isBot)) {
      saved.bots = found.bots;
    }
    saved.learned = found.learned === true;
    if (Number.isInteger(found.games)) saved.games = found.games!;
    saved.sound = found.sound !== false;
    // Versions before 0.3.1 never asked, but whoever switched the sound off has answered.
    saved.asked = found.asked === true || !saved.sound;
    saved.vibration = found.vibration !== false;
  } catch {
    // Private mode, or something else wrote to the storage. The game works without it.
  }
  return saved;
}

export function useSaved(): [Saved, (change: Partial<Saved>) => void] {
  const [saved, setSaved] = useState(load);
  const change = (update: Partial<Saved>) =>
    setSaved((old) => {
      const next = { ...old, ...update };
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        // See above.
      }
      return next;
    });
  return [saved, change];
}
