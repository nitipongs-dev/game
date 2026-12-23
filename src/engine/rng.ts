import { sha256, sha256Hex } from './sha256.ts';

/** Returns a whole number from 0 to `limit - 1`, each equally likely. */
export type RandomInt = (limit: number) => number;

const WORD_RANGE = 2 ** 32;

/**
 * A random stream for one purpose in one game, such as "deck:0" or "card:3:7".
 *
 * The same seed and label always give the same numbers, so a finished game can be checked from its
 * seed alone. Streams with different labels are unrelated, so nothing a player sees on a card says
 * anything about the numbers still in the bag.
 */
export function randomStream(seed: string, label: string): RandomInt {
  let block = new Uint32Array(0);
  let used = 0;
  let counter = 0;
  const nextWord = (): number => {
    if (used === block.length) {
      block = sha256(`${seed}|${label}|${counter++}`) as Uint32Array<ArrayBuffer>;
      used = 0;
    }
    return block[used++];
  };
  return (limit) => {
    // Words above the last full multiple of `limit` would favour the low numbers, so skip them.
    const ceiling = WORD_RANGE - (WORD_RANGE % limit);
    let word = nextWord();
    while (word >= ceiling) word = nextWord();
    return word % limit;
  };
}

export function shuffled<T>(items: readonly T[], random: RandomInt): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = random(i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** Published when a game starts. The seed is revealed at the end, and must hash to this value. */
export const commitment = (seed: string): string => sha256Hex(seed);
