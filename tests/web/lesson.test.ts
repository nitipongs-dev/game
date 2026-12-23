import { expect, it } from 'vitest';
import { boardFor, isMarked } from '../../src/engine/index.ts';
import { startLesson, STEPS, tapCell, toStep } from '../../src/web/lesson.ts';
import type { Lesson } from '../../src/web/lesson.ts';
import { pointsOf } from '../../src/web/turn.ts';

/** The number that is out, the numbers on the cells that can be marked, and what each mark costs. */
function shown({ state, card }: Lesson) {
  const { current, options, status } = boardFor(state, 0);
  return { current, status, options: options.map(({ cell, tokens }) => [card.numbers[cell], tokens]) };
}

function tap(lesson: Lesson, number: number) {
  const result = tapCell(lesson, lesson.card.numbers.indexOf(number));
  if (!result) throw new Error(`${number} cannot be marked`);
  return { ...result, points: result.events.reduce((sum, event) => sum + pointsOf(event), 0) };
}

it('teaches one idea per number, with exactly the points and choices that its words promise', () => {
  let lesson = startLesson();
  expect(STEPS).toEqual(['mark', 'line', 'combo', 'shift']);

  expect(shown(lesson)).toEqual({ current: 7, status: 'choosing', options: [[7, 0]] });
  const first = tap(lesson, 7);
  expect(first.points).toBe(0);

  lesson = toStep(first.lesson, 'line');
  expect(shown(lesson)).toEqual({ current: 4, status: 'choosing', options: [[4, 0]] });
  const line = tap(lesson, 4);
  expect(line.events.filter(({ type }) => type === 'line')).toMatchObject([{ icon: 'gem', points: 10 }]);
  expect(line.points).toBe(40);

  lesson = toStep(line.lesson, 'combo');
  expect(shown(lesson)).toEqual({ current: 3, status: 'choosing', options: [[3, 0]] });
  const wild = tap(lesson, 3);
  expect(shown(wild.lesson).status).toBe('wild');
  const full = tap(wild.lesson, 9);
  expect(wild.points + full.points).toBe(110);
  expect(full.events.map(({ type }) => type)).toContain('fullCard');
  expect(shown(full.lesson).status).toBe('done');

  lesson = toStep(full.lesson, 'shift');
  expect(shown(lesson)).toEqual({ current: 5, status: 'choosing', options: [[6, 1], [4, 1]] });
  expect(tap(lesson, 4).lesson.state.players[0].tokens).toBe(0);
  expect(tap(lesson, 6).lesson.state.players[0].tokens).toBe(0);
});

it('keeps the full card on the screen until the next step', () => {
  let lesson = toStep(tap(toStep(tap(startLesson(), 7).lesson, 'line'), 4).lesson, 'combo');
  const { id } = lesson.card;
  lesson = tap(tap(lesson, 3).lesson, 9).lesson;
  expect(lesson.card.id).toBe(id);
  expect(lesson.card.numbers.every((_, cell) => isMarked(lesson.card.marked, cell))).toBe(true);
  expect(toStep(lesson, 'shift').card.id).not.toBe(id);
});

it('ignores taps on every other cell and never changes the lesson it was given', () => {
  const lesson = startLesson();
  const before = structuredClone(lesson);
  lesson.card.numbers.forEach((number, cell) => number !== 7 && expect(tapCell(lesson, cell)).toBeNull());
  tap(lesson, 7);
  expect(lesson).toEqual(before);
});
