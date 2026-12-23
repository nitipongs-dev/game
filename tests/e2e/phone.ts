import { expect, test as base } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { TEXTS } from '../../src/web/text/index.ts';
import type { Lang, Text } from '../../src/web/text/index.ts';

interface Options {
  lang: Lang;
}

/** A phone in someone's hand. Cards, numbers and bots are the same every time, and time only passes on request. */
export class Phone {
  readonly page: Page;
  readonly t: Text;

  constructor(page: Page, lang: Lang) {
    this.page = page;
    this.t = TEXTS[lang];
  }

  /** Opens the game. `saved` is what the phone remembers from earlier visits. */
  async open(saved: object = {}): Promise<void> {
    await this.page.addInitScript((stored) => {
      let state = 12345;
      const random = () => {
        state = (state + 0x6d2b79f5) | 0;
        let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
        mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
        return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
      };
      Math.random = random;
      crypto.getRandomValues = (array) => {
        const bytes = array as unknown as Uint8Array;
        for (let i = 0; i < bytes.length; i++) bytes[i] = random() * 256;
        return array;
      };
      if (localStorage.getItem('game') === null) localStorage.setItem('game', JSON.stringify(stored));
    }, saved);
    // Time runs while the page loads, and stands still from then on.
    await this.page.clock.install({ time: '2026-01-01T09:00:00' });
    await this.page.goto('/');
    await this.page.evaluate(() => document.fonts.ready);
    await this.page.clock.pauseAt('2026-01-01T09:01:00');
  }

  button(name: string | RegExp): Locator {
    return this.page.getByRole('button', { name, exact: typeof name === 'string' });
  }

  async tap(name: string | RegExp): Promise<void> {
    await this.button(name).click();
  }

  /** Lets every moment pass, one after the other. */
  wait(seconds: number): Promise<void> {
    return this.page.clock.runFor(seconds * 1000);
  }

  /** Jumps ahead. Everything that was due on the way happens once, at the end. Much quicker than waiting. */
  skip(seconds: number): Promise<void> {
    return this.page.clock.fastForward(seconds * 1000);
  }

  /** Goes from the home screen of a phone that has seen the tutorial to the first number. */
  async startGame(): Promise<void> {
    await this.tap(this.t.home.play);
    await this.startGameFromTable();
  }

  async startGameFromTable(): Promise<void> {
    await this.tap(this.t.table.start);
    await this.page.locator('.pick-card').first().click();
    await this.tap(this.t.pick.confirm);
    await this.wait(3);
    await expect(this.page.locator('.ball')).toBeVisible();
  }

  /** What can be done right now, read in one go to keep long games quick. */
  private moves() {
    return this.page.evaluate(() => {
      const cells = [...document.querySelectorAll('.slot-card .cell')];
      // A full card stays on top of the new one for a moment.
      const find = (way: string) =>
        cells.findIndex((cell) => cell.matches(`.cell-${way}`) && !cell.closest('.slot')!.querySelector('.slot-leaving'));
      return {
        screen: document.querySelector('main')!.classList[1],
        wild: find('wild'),
        exact: find('exact'),
        shift: find('shift'),
      };
    });
  }

  /** Marks the first cell that is open, or waits a moment. Returns the screen it found and how it marked. */
  async step(): Promise<{ screen: string; way: 'wild' | 'exact' | 'shift' | null }> {
    const { screen, wild, exact, shift } = await this.moves();
    if (screen === 'summary') await this.tap(this.t.scores.ready);
    if (screen !== 'play') return { screen, way: null };
    const way = wild >= 0 ? 'wild' : exact >= 0 ? 'exact' : shift >= 0 ? 'shift' : null;
    if (way) await this.page.locator('.slot-card .cell').nth({ wild, exact, shift }[way]).click();
    else await this.skip(1);
    return { screen, way };
  }

  async playUntil(done: (step: Awaited<ReturnType<Phone['step']>>) => boolean | Promise<boolean>): Promise<void> {
    for (let count = 0; !(await done(await this.step())); count++) {
      if (count > 1500) throw new Error('This never happens');
    }
  }

  /**
   * Fails when anything on the screen has to be scrolled, is cut off, or sits under something else.
   * It looks twice, the second time with wider letters, because no two phones draw text equally wide.
   */
  async expectToFit(): Promise<void> {
    const problems = await this.page.evaluate(() => {
      const found: string[] = [];
      const top = document.querySelector('dialog') ?? document.querySelector('main')!;
      const look = (letters: string) => {
        for (const box of [document.documentElement, top, ...top.querySelectorAll('.board, .pick-cards, .rival-name, .seats b, .final-head')]) {
          if (box.scrollHeight > box.clientHeight + 1 || box.scrollWidth > box.clientWidth + 1) {
            const name = `${box.tagName} ${box.className} ${box.textContent!.slice(0, 12)}`;
            found.push(`${letters}, ${name}: ${box.scrollWidth}×${box.scrollHeight} in ${box.clientWidth}×${box.clientHeight}`);
          }
        }
        for (const button of top.querySelectorAll<HTMLElement>('button:not(:disabled)')) {
          const { left, top: y, right, bottom } = button.getBoundingClientRect();
          const hit = document.elementFromPoint((left + right) / 2, (y + bottom) / 2);
          const cut = left < 0 || y < 0 || right > innerWidth || bottom > innerHeight;
          if (cut || !button.contains(hit)) {
            found.push(`${letters}, button "${button.textContent}" is ${cut ? 'cut off' : 'covered'}`);
          }
          const words = document.createRange();
          words.selectNodeContents(button);
          const inside = words.getBoundingClientRect();
          if (inside.width > right - left + 1) found.push(`${letters}, "${button.textContent}" is wider than its button`);
        }
      };
      look('usual letters');
      const wider = new CSSStyleSheet();
      wider.replaceSync('* { letter-spacing: 0.02em !important }');
      document.adoptedStyleSheets = [wider];
      look('wide letters');
      document.adoptedStyleSheets = [];
      return found;
    });
    expect(problems).toEqual([]);
  }
}

/** Every test gets a phone, and fails if the browser complains about anything, such as a blocked file. */
export const test = base.extend<Options & { phone: Phone }>({
  lang: ['th', { option: true }],
  phone: async ({ page, lang }, use) => {
    const complaints: string[] = [];
    page.on('console', (message) => {
      if (['error', 'warning'].includes(message.type())) complaints.push(message.text());
    });
    page.on('pageerror', (error) => complaints.push(String(error)));
    await use(new Phone(page, lang));
    expect(complaints).toEqual([]);
  },
});

export { expect };
