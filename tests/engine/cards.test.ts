import { describe, expect, it } from 'vitest';
import { CENTRE, CONFIG, createCard, createDeck, LINES, LINES_THROUGH, markedCount } from '../../src/engine/index.ts';

const cards = Array.from({ length: 400 }, (_, i) => createCard(`cards-${i % 20}`, i % 8, i % 12, CONFIG));

describe('cards', () => {
  it('have a FREE centre and eight different numbers from 1 to 9', () => {
    for (const { numbers, marked } of cards) {
      const others = numbers.filter((_, cell) => cell !== CENTRE);
      expect(numbers[CENTRE]).toBe(0);
      expect(marked).toBe(1 << CENTRE);
      expect(markedCount(marked)).toBe(1);
      expect(new Set(others).size).toBe(8);
      expect(others.every((n) => n >= 1 && n <= 9)).toBe(true);
    }
  });

  it('carry the six icons of their kind', () => {
    for (const { kind, icons } of cards) expect([...icons].sort()).toEqual([...CONFIG.icons[kind]].sort());
  });

  it('come as two Chain and two Treasure in every four', () => {
    for (let seat = 0; seat < 8; seat++) {
      for (let cycle = 0; cycle < 4; cycle++) {
        const kinds = [0, 1, 2, 3].map((i) => createCard('supply', seat, cycle * 4 + i, CONFIG).kind);
        expect(kinds.sort()).toEqual(['chain', 'chain', 'treasure', 'treasure']);
      }
    }
  });

  it('depend only on the seed, the seat and their place in the supply', () => {
    expect(createCard('a', 1, 5, CONFIG)).toEqual(createCard('a', 1, 5, CONFIG));
    expect(createCard('a', 1, 5, CONFIG).numbers).not.toEqual(createCard('a', 2, 5, CONFIG).numbers);
    expect(createCard('a', 1, 5, CONFIG).numbers).not.toEqual(createCard('b', 1, 5, CONFIG).numbers);
  });
});

describe('lines', () => {
  it('are three rows and three columns, without diagonals', () => {
    expect(LINES).toHaveLength(6);
    expect(LINES).not.toContainEqual([0, 4, 8]);
    expect(LINES).not.toContainEqual([2, 4, 6]);
  });

  it('cross every cell exactly twice', () => {
    LINES_THROUGH.forEach((lines, cell) => {
      expect(lines).toHaveLength(2);
      for (const line of lines) expect(LINES[line]).toContain(cell);
    });
  });
});

describe('the bag', () => {
  it('holds two balls of every number', () => {
    for (let round = 0; round < 50; round++) {
      const deck = createDeck('bag', round, CONFIG);
      expect(deck.sort((a, b) => a - b)).toEqual([1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9]);
    }
  });

  it('comes out in a new order every round', () => {
    expect(createDeck('bag', 0, CONFIG)).not.toEqual(createDeck('bag', 1, CONFIG));
  });
});
