import assert from 'node:assert/strict';
import * as fc from 'fast-check';
import {
  CONFIG,
  createCard,
  createGame,
  endRound,
  holdCard,
  markCell,
  moveOptions,
  nextDraw,
  passDraw,
  playDraw,
  startRound,
  totalPoints,
} from '../../src/engine/index.ts';
import type { BotLevel, Card, GameEvent, GameState, Noise } from '../../src/engine/index.ts';
import { LEVELS, noiseFrom } from './helpers.ts';

const ROWS_AND_COLUMNS = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
];

interface Paper {
  card: Card;
  marks: Set<number>;
  paidLines: Set<number>;
}

const paper = (card: Card): Paper => ({ card, marks: new Set([4]), paidLines: new Set() });

/**
 * A second, deliberately plain version of the rules, written straight from docs/RULES.en.md.
 *
 * It only believes the marks. It repeats them on its own paper cards, works out by itself what
 * should have happened, and compares that with what the engine reported.
 */
export class Referee {
  private readonly state: GameState;
  private readonly players: {
    papers: Paper[];
    next: Card | null;
    dealt: number;
    tokens: number;
    points: number;
    lines: number;
    gems: number;
    fullCards: number;
    bestCombo: number;
  }[];

  /** Call this when everyone has kept a card back, before the first draw. */
  constructor(state: GameState) {
    this.state = state;
    this.players = state.players.map(({ cards, held }) => ({
      papers: cards.map(paper),
      next: held,
      dealt: 4,
      tokens: 1,
      points: 0,
      lines: 0,
      gems: 0,
      fullCards: 0,
      bestCombo: 0,
    }));
  }

  /** Checks everything one seat did, or received, in the current draw. */
  check(seat: number, events: readonly GameEvent[]): void {
    const me = this.players[seat];
    const number = this.state.current!;
    const canMark = (distance: number): boolean =>
      me.papers.some(({ card, marks }) =>
        card.numbers.some((n, cell) => !marks.has(cell) && Math.abs(n - number) === distance),
      );
    const exact = canMark(0);
    const neighbour = me.tokens > 0 && canMark(1);

    const expected: GameEvent[] = [];
    let marks = 0;
    let wilds = 0;
    let combo = 0;
    for (const event of events) {
      if (event.type !== 'mark') continue;
      const { slot, cell, source } = event;
      const { card, marks: marked, paidLines } = me.papers[slot];
      assert.ok(!marked.has(cell), 'a cell was marked twice');
      if (source === 'wild') {
        assert.ok(wilds > 0, 'a Wild was used that nobody earned');
        wilds -= 1;
      } else {
        assert.equal(marks, 0, 'the number was used twice');
        assert.equal(Math.abs(card.numbers[cell] - number), source === 'shift' ? 1 : 0, 'the number does not match');
        if (source === 'shift') {
          assert.ok(me.tokens > 0, 'a ±1 was used that nobody had');
          me.tokens -= 1;
        }
      }
      marks += 1;
      marked.add(cell);
      expected.push(event);

      ROWS_AND_COLUMNS.forEach((cells, line) => {
        if (paidLines.has(line) || !cells.every((each) => marked.has(each))) return;
        paidLines.add(line);
        combo += 1;
        const icon = card.icons[line];
        me.lines += 1;
        me.points += 10 * combo;
        if (icon === 'wild') wilds += 1;
        if (icon === 'shift') me.tokens = Math.min(3, me.tokens + 1);
        if (icon === 'gem') {
          me.gems += 1;
          me.points += 30;
        }
        expected.push({ type: 'line', seat, slot, line, combo, points: 10 * combo, icon });
      });

      if (marked.size === 9) {
        me.fullCards += 1;
        me.points += 50;
        const next = me.next ?? createCard(this.state.secret.seed, seat, me.dealt++, CONFIG);
        me.next = null;
        me.papers[slot] = paper(next);
        expected.push({ type: 'fullCard', seat, slot, points: 50, nextCardId: next.id });
      }
    }

    if (marks === 0) {
      assert.ok(!exact, 'a number that fits was skipped');
      if (neighbour) expected.push({ type: 'pass', seat });
      else {
        me.tokens = Math.min(3, me.tokens + 1);
        expected.push({ type: 'freeToken', seat });
      }
    }
    me.bestCombo = Math.max(me.bestCombo, combo);
    assert.equal(wilds, 0, 'a Wild was left unused');
    assert.deepEqual(events, expected);
    this.compare(seat);
  }

  private compare(seat: number): void {
    const me = this.players[seat];
    const player = this.state.players[seat];
    const { lines, gems, fullCards, bestCombo } = player.score;
    assert.deepEqual(
      { tokens: player.tokens, points: totalPoints(player.score), lines, gems, fullCards, bestCombo },
      {
        tokens: me.tokens,
        points: me.points,
        lines: me.lines,
        gems: me.gems,
        fullCards: me.fullCards,
        bestCombo: me.bestCombo,
      },
    );
    player.cards.forEach((card, slot) => {
      const { card: expected, marks } = me.papers[slot];
      assert.equal(card.id, expected.id);
      for (let cell = 0; cell < 9; cell++) assert.equal(((card.marked >> cell) & 1) === 1, marks.has(cell));
    });
  }
}

/** Makes any legal move, good or bad, and passes now and then when that is allowed. */
function playRandomly(state: GameState, seat: number, noise: Noise): GameEvent[] {
  const player = state.players[seat];
  const events: GameEvent[] = [];
  while (player.status !== 'done') {
    const options = moveOptions(state, player);
    const mayPass = player.status === 'choosing' && options.every((option) => option.tokens === 1);
    const pick = options[Math.floor(noise() * (options.length + Number(mayPass)))];
    const result = pick ? markCell(state, seat, pick.slot, pick.cell) : passDraw(state, seat);
    assert.ok(result.ok);
    events.push(...result.events);
  }
  return events;
}

/** Plays whole games between random players and bots of every level, with the referee watching each draw. */
export function refereeGames(games: number, minSeats: number, maxSeats: number): void {
  const anyPlayer = fc.constantFrom<BotLevel | 'random'>('random', ...LEVELS);
  const anyTable = fc.array(anyPlayer, { minLength: minSeats, maxLength: maxSeats });
  fc.assert(
    fc.property(fc.string(), fc.nat(), anyTable, (seed, luck, players) => {
      const noise = noiseFrom(luck);
      const state = createGame(seed, players.length);
      players.forEach((_, seat) => holdCard(state, seat, Math.floor(noise() * 4)));
      const referee = new Referee(state);
      while (state.phase !== 'finished') {
        startRound(state);
        for (let draw = 0; draw < CONFIG.drawsPerRound; draw++) {
          const dealt = nextDraw(state);
          players.forEach((player, seat) => {
            const events = dealt.filter((event) => event.seat === seat);
            if (player === 'random') events.push(...playRandomly(state, seat, noise));
            else events.push(...playDraw(state, seat, player, noise));
            referee.check(seat, events);
          });
        }
        endRound(state);
      }
    }),
    { numRuns: games },
  );
}
