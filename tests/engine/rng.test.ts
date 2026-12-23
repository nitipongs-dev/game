import { createHash } from 'node:crypto';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { commitment, randomStream, shuffled } from '../../src/engine/index.ts';
import { sha256Hex } from '../../src/engine/sha256.ts';

const nodeHash = (text: string): string => createHash('sha256').update(text, 'utf8').digest('hex');

describe('sha256', () => {
  it('matches the hash in Node for any text', () => {
    fc.assert(
      fc.property(fc.string({ unit: 'binary', maxLength: 300 }), (text) => sha256Hex(text) === nodeHash(text)),
      { numRuns: 500 },
    );
  });

  it('pads messages of every length around a block boundary', () => {
    for (let length = 0; length <= 130; length++) {
      const text = 'a'.repeat(length);
      expect(sha256Hex(text)).toBe(nodeHash(text));
    }
  });
});

describe('randomStream', () => {
  const take = (seed: string, label: string, limit: number, count: number): number[] => {
    const random = randomStream(seed, label);
    return Array.from({ length: count }, () => random(limit));
  };

  it('repeats itself for the same seed and label only', () => {
    const first = take('seed', 'deck:0', 1000, 20);
    expect(take('seed', 'deck:0', 1000, 20)).toEqual(first);
    expect(take('seed', 'deck:1', 1000, 20)).not.toEqual(first);
    expect(take('other', 'deck:0', 1000, 20)).not.toEqual(first);
  });

  it('gives every number the same chance', () => {
    const count = 90_000;
    const seen = new Array<number>(9).fill(0);
    for (const value of take('fair', 'numbers', 9, count)) seen[value] += 1;
    const expected = count / 9;
    const chiSquare = seen.reduce((sum, times) => sum + (times - expected) ** 2 / expected, 0);
    // With 8 degrees of freedom a fair stream stays below 26.1 in 999 runs out of 1,000.
    expect(chiSquare).toBeLessThan(26.1);
  });

  it('shuffles without losing or adding anything', () => {
    fc.assert(
      fc.property(fc.array(fc.nat()), fc.string(), (items, seed) => {
        const before = [...items];
        const result = shuffled(items, randomStream(seed, 'test'));
        expect(items).toEqual(before);
        expect([...result].sort((a, b) => a - b)).toEqual([...items].sort((a, b) => a - b));
      }),
    );
  });
});

it('publishes a commitment that anyone can check with a normal SHA-256 tool', () => {
  expect(commitment('a secret seed')).toBe(nodeHash('a secret seed'));
});
