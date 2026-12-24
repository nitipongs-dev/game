import type { Page } from '@playwright/test';
import { expect, test } from './phone.ts';

test.use({ viewport: { width: 360, height: 560 } });

/** Marks the first cell that is open, however much it moves. Returns the word that pops up, or null if none was open. */
const mark = async (page: Page): Promise<string | null> => {
  const marked = await page.evaluate(() => {
    const open = [...document.querySelectorAll<HTMLButtonElement>('.slot-card .cell:enabled')];
    const cell = open.find((each) => !each.closest('.slot')!.querySelector('.slot-leaving'));
    cell?.click();
    return cell !== undefined;
  });
  if (!marked) return null;
  const [word = ''] = await page.locator('.shout b').allTextContents();
  return word.replace(/!.*/, '!');
};

/** What moves right now, by class and by the name of the movement. The shake comes from code and has no name. */
const moving = (page: Page) =>
  page.evaluate(() => {
    const names = document.getAnimations().map((each) => {
      const { classList, parentElement } = (each.effect as KeyframeEffect).target as HTMLElement;
      return `${classList[0] ?? parentElement!.classList[0]} ${(each as CSSAnimation).animationName ?? 'shake'}`;
    });
    return [...new Set(names)];
  });

/** Holds every movement at several moments, and expects the page to stay as large as the screen. */
const expectToStayInside = async (page: Page, seconds: number) => {
  const outside = await page.evaluate((until) => {
    const found: string[] = [];
    const movements = document.getAnimations();
    movements.forEach((each) => each.pause());
    for (let at = 0; at <= until; at += 50) {
      movements.forEach((each) => (each.currentTime = at));
      const { scrollWidth, scrollHeight } = document.documentElement;
      if (scrollWidth > innerWidth || scrollHeight > innerHeight) found.push(`${at} ms: ${scrollWidth}×${scrollHeight}`);
    }
    movements.forEach((each) => each.play());
    return found;
  }, seconds * 1000);
  expect(outside).toEqual([]);
};

/** Plays to the end, and stops at the first BINGO!, RUSH! and YO!. */
const playThrough = async (page: Page, skip: () => Promise<unknown>, look: (word: string) => Promise<unknown>) => {
  const seen = new Set<string>();
  while (!(await page.locator('.final').count())) {
    if (await page.locator('.summary').count()) await page.locator('.screen-foot .button-main').click();
    const word = await mark(page);
    if (word && !seen.has(word)) {
      seen.add(word);
      await look(word);
    }
    if (word === null) await skip();
  }
  expect([...seen].sort()).toEqual(['BINGO!', 'RUSH!', 'YO!']);
};

test.describe('with motion', () => {
  test.use({ contextOptions: { reducedMotion: 'no-preference' } });

  test('every celebration moves, and the page never grows', async ({ phone }) => {
    const { page } = phone;
    await phone.open({ learned: true, asked: true });
    await phone.startGame();
    await playThrough(page, () => phone.skip(1), async (word) => {
      const names = await moving(page);
      expect(names).toEqual(expect.arrayContaining(['slot shake', 'shout shout']));
      if (word === 'BINGO!') expect(names).not.toContain('speed whoosh');
      if (word === 'RUSH!') expect(names).toContain('speed whoosh');
      if (word === 'YO!') expect(names).toEqual(expect.arrayContaining(['slot-leaving turn-away', 'slot-card turn-up']));
      await expectToStayInside(page, 1);
    });

    const [paper, ...podium] = await moving(page);
    expect(paper).toMatch(/^colour-\d confetti$/);
    expect(podium.sort()).toEqual(['helmet jump', 'podium-1 step-up', 'podium-2 step-up', 'podium-3 step-up']);
    await expectToStayInside(page, 4.5);
    const paperLeft = await page.evaluate(() => {
      document.getAnimations().forEach((each) => each.finish());
      return [...document.querySelectorAll('.confetti i')].filter((each) => each.getBoundingClientRect().top < innerHeight).length;
    });
    expect(paperLeft).toBe(0);
  });
});

test('a phone that asks for less motion gets the words and the podium without it', async ({ phone }) => {
  const { page } = phone;
  await phone.open({ learned: true, asked: true });
  await phone.startGame();
  await playThrough(page, () => phone.skip(1), async () => {
    await expect(page.locator('.shout b')).toBeVisible();
    // The word stands still, and then it is gone.
    expect(await moving(page)).toEqual(['shout shout-still']);
    for (const line of await page.locator('.speed i').all()) await expect(line).toHaveCSS('opacity', '0');
  });
  expect(await moving(page)).toEqual([]);
  await expect(page.locator('.confetti')).toBeHidden();
  await expect(page.locator('.podium li')).toHaveCount(3);
});
