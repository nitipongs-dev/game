import type { Page } from '@playwright/test';
import { CONFIG, TIMERS } from '../../src/engine/index.ts';
import { expect, test } from './phone.ts';

test.use({ viewport: { width: 390, height: 664 } });

/** The scoreboard as rows of text. */
const rowsOf = (page: Page) =>
  page
    .locator('.scores tbody tr')
    .evaluateAll((rows) => rows.map((row) => [...row.children].map((cell) => cell.textContent!.trim())));
const points = (text: string) => Number(text.replaceAll(',', ''));

test('a newcomer learns the game, plays it to the end and plays again', async ({ phone }) => {
  const { page, t } = phone;
  await phone.open();
  await phone.tap(t.home.play);
  await phone.tap(t.sound.on);
  await expect(page.getByText(t.tutorial.steps.mark.text)).toBeVisible();
  for (const [step, taps] of [['mark', [3]], ['line', [5]], ['combo', [2, 8]], ['shift', [7]]] as const) {
    await expect(phone.button(t.next)).toBeDisabled();
    for (const cell of taps) await page.locator('.tutorial-card .cell').nth(cell).click();
    await expect(page.getByText(t.tutorial.steps[step].done)).toBeVisible();
    await phone.tap(t.next);
  }
  await phone.tap(t.tutorial.steps.ready.done);
  await phone.startGameFromTable();

  await phone.playUntil(({ screen }) => screen === 'final');
  const rows = await rowsOf(page);
  expect(rows).toHaveLength(4);
  const totals = rows.map((row) => points(row.at(-1)!));
  expect(totals).toEqual([...totals].sort((a, b) => b - a));
  await expect(page.locator('.prizes li')).toHaveCount(3);

  // Tapping a player shows the points of every round, and they add up.
  await page.locator('.scores-name').first().click();
  const [, , rounds, total] = (await rowsOf(page))[0];
  const each = [...rounds.matchAll(/R\d ([\d,]+?)(?=R\d|$)/g)].map(([, round]) => points(round));
  expect(each).toHaveLength(CONFIG.rounds);
  expect(each.reduce((sum, round) => sum + round, 0)).toBe(points(total));

  await phone.tap(t.final.rematch);
  await expect(page.getByRole('heading', { name: t.pick.title })).toBeVisible();
  await phone.wait(TIMERS.pick + TIMERS.gameStart);
  await expect(page.getByText(t.play.round(1, CONFIG.rounds))).toBeVisible();
  await expect(page.locator('.play-score b')).toHaveText('0');
});

test('a game plays itself to the end when nobody touches the phone', async ({ phone }) => {
  const { page, t } = phone;
  await phone.open({ learned: true, asked: true });
  await phone.startGame();
  await phone.wait(TIMERS.reveal + TIMERS.mark + 0.2);
  await expect(page.locator('.hint')).toContainText(t.hint.timeUp);
  while ((await page.locator('.final').count()) === 0) await phone.skip(5);
  await expect(page.locator('.scores tbody tr')).toHaveCount(4);
});

test.describe('the clock stands still', () => {
  test.beforeEach(async ({ phone }) => {
    await phone.open({ learned: true, asked: true });
    await phone.startGame();
    await phone.wait(5);
  });

  test.afterEach(async ({ phone }) => {
    const { page, t } = phone;
    const left = page.locator('.ball-left');
    const before = await left.textContent();
    await phone.skip(10 * 60);
    await expect(left).toHaveText(before!);
    await expect(page.getByText(t.play.draw(1, CONFIG.drawsPerRound))).toBeVisible();

    await phone.tap(t.close);
    await expect(page.locator('dialog')).toHaveCount(0);
    await phone.wait(2);
    expect(Number(before) - Number(await left.textContent())).toBe(2);
  });

  test('in the menu', async ({ phone }) => {
    await phone.tap(phone.t.play.menu);
  });

  test('while someone reads the scoreboard', async ({ phone }) => {
    await phone.tap(phone.t.play.scores);
  });

  test('after the back button of the phone, which never leaves the game', async ({ phone }) => {
    await phone.page.goBack();
    await expect(phone.page.getByRole('dialog', { name: phone.t.menu.title })).toBeVisible();
  });

  test('while the phone shows another app', async ({ phone }) => {
    await phone.page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: true });
      document.dispatchEvent(new Event('visibilitychange'));
      Object.defineProperty(document, 'hidden', { configurable: true, value: false });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect(phone.page.getByRole('dialog', { name: phone.t.menu.title })).toBeVisible();
  });
});

test('leaving takes two taps, and whatever closes the menu brings the game back', async ({ phone }) => {
  const { page, t } = phone;
  const menu = page.getByRole('dialog', { name: t.menu.title });
  await phone.open({ learned: true, asked: true });
  await phone.startGame();
  // The second time in a row, a browser closes the menu without letting the page object.
  for (const close of [() => page.goBack(), () => page.keyboard.press('Escape'), () => page.keyboard.press('Escape')]) {
    await page.goBack();
    await expect(menu).toBeVisible();
    await close();
    await expect(menu).toHaveCount(0);
  }
  await phone.wait(3);
  await expect(page.locator('.ball-left')).toHaveText('11');

  await phone.tap(t.play.menu);
  await phone.tap(t.menu.leave);
  await expect(page.locator('.play')).toBeVisible();
  await phone.tap(t.menu.sure);
  await expect(phone.button(t.home.play)).toBeVisible();
});

test('the phone remembers the language, the table, the finished tutorial and the wish for silence', async ({ phone }) => {
  const { page } = phone;
  await phone.open();
  await phone.tap('EN');
  await phone.tap('Play vs bots');
  await phone.tap('Play in silence');
  await phone.tap('Skip');
  await phone.tap('Remove Rocket');
  await page.getByRole('group', { name: 'Skill of Vroom' }).getByRole('button', { name: 'Hard' }).click();
  await page.reload();
  await phone.tap('Play vs bots');
  await expect(page.getByRole('listitem').filter({ hasText: 'Hard' })).toHaveCount(2);
  await expect(page.getByRole('group', { name: 'Skill of Vroom' }).getByRole('button', { name: 'Hard' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await phone.tap('Back');
  await expect(phone.button('Turn the sound on')).toBeVisible();
});

test('a tester copies a text with the numbers of the game and no names', async ({ phone, context }) => {
  const { page, t } = phone;
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await phone.open({ learned: true, asked: true });
  await phone.startGame();
  await phone.playUntil(({ screen }) => screen === 'final');
  await phone.tap(t.final.feedback);
  await phone.tap(t.feedback.wantsMore.yes);
  await phone.tap(t.feedback.understood.round);
  await phone.tap(t.feedback.copy);
  await expect(page.getByText(t.feedback.copied)).toBeVisible();
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toContain(`${t.feedback.wantsMore.yes} / `);
  expect(text).toContain(t.feedback.understood.round);
  expect(text).toMatch(/เสียง: เปิด \(เล่นไป [1-9]\d+ ครั้ง\) สั่น: เปิด$/);
  for (const name of t.bots) expect(text).not.toContain(name);
});
