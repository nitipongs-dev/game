import type { Lang } from '../../src/web/text/index.ts';
import { expect, test } from './phone.ts';

/** What is left of the screen between the bars of the browser, from the smallest Android to the largest iPhone. */
const SIZES = [
  [360, 560],
  [375, 553],
  [390, 664],
  [412, 785],
  [430, 932],
] as const;

/** The menu has one line more on an iPhone, about its silent mode. */
const userAgent = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_5 like Mac OS X) AppleWebKit/605.1.15';

const LEVELS = ['easy', 'normal', 'hard'] as const;
const tableOf = (size: number) =>
  Array.from({ length: size - 1 }, (_, persona) => ({ kind: 'bot', level: LEVELS[persona % 3], persona }));

for (const lang of ['th', 'en'] as const satisfies Lang[]) {
  for (const [width, height] of SIZES) {
    test.describe(`${width}×${height} ${lang}`, () => {
      test.use({ lang, viewport: { width, height }, userAgent });

      test('nothing has to be scrolled before the game', async ({ phone }) => {
        const { page, t } = phone;
        await phone.open({ lang });
        await phone.expectToFit();
        await phone.tap(t.home.howTo);
        await phone.expectToFit();
        await phone.tap(t.help.tutorial);
        for (const taps of [[3], [5], [2, 8], [7]]) {
          await phone.expectToFit();
          for (const cell of taps) await page.locator('.tutorial-card .cell').nth(cell).click();
          await phone.expectToFit();
          await phone.tap(t.next);
        }
        await phone.expectToFit();
        await phone.tap(t.tutorial.steps.ready.done);
        for (let seats = 4; seats < 8; seats++) await phone.tap(/^\+/);
        await phone.expectToFit();
      });

      for (const seats of [2, 4, 8]) {
        test(`nothing has to be scrolled in a game for ${seats}`, async ({ phone }) => {
          const { page, t } = phone;
          await phone.open({ lang, learned: true, bots: tableOf(seats) });
          await phone.tap(t.home.play);
          await phone.expectToFit();
          await phone.tap(t.table.start);
          await page.locator('.pick-card').nth(1).click();
          await phone.expectToFit();
          await phone.tap(t.pick.confirm);
          await phone.expectToFit();

          const seen = new Set<string>();
          await phone.playUntil(async ({ screen, way }) => {
            const scene = way ?? screen;
            if (!seen.has(scene)) {
              seen.add(scene);
              await phone.expectToFit();
              if (screen === 'play') {
                const sizes = await page.locator('.slot-card .cell').evaluateAll((cells) =>
                  cells.map((cell) => cell.getBoundingClientRect()).map(({ width, height }) => Math.min(width, height)),
                );
                expect(Math.min(...sizes)).toBeGreaterThanOrEqual(44);
              }
            }
            return screen === 'final';
          });
          expect([...seen].sort()).toEqual(['exact', 'final', 'play', 'shift', 'summary', 'wild']);

          await phone.tap(t.final.feedback);
          await phone.expectToFit();
        });
      }

      test('nothing has to be scrolled on top of a game', async ({ phone }) => {
        const { page, t } = phone;
        await phone.open({ lang, learned: true, bots: tableOf(8) });
        await phone.startGame();
        await phone.tap(t.play.menu);
        await expect(page.getByText(t.feel.silenced)).toBeVisible();
        await phone.expectToFit();
        await phone.tap(t.home.howTo);
        await phone.expectToFit();
        await phone.tap(t.close);
        await phone.tap(t.menu.resume);
        await phone.tap(t.play.scores);
        await phone.expectToFit();
        await expect(page.locator('dialog tbody tr')).toHaveCount(8);
      });
    });
  }
}
