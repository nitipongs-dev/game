import type { Page } from '@playwright/test';
import { TIMERS } from '../../src/engine/index.ts';
import { expect, test } from './phone.ts';

test.use({ viewport: { width: 390, height: 664 } });

/** What the page asked of the loudspeaker and of the motor. */
interface Log {
  speakers: AudioContext[];
  /** Oscillators and other sources that began to play. */
  sources: number;
  /** Sounds that were ended early. */
  fades: number;
  buzzes: number[][];
  /** Switches that a finger flipped. */
  ticks: number;
}
declare global {
  interface Window {
    log: Log;
  }
}

/** Has to come before the game opens. */
const listen = (page: Page) =>
  page.addInitScript(() => {
    const log: Log = { speakers: [], sources: 0, fades: 0, buzzes: [], ticks: 0 };
    window.log = log;
    window.AudioContext = class extends AudioContext {
      constructor() {
        super();
        log.speakers.push(this);
      }
    };
    for (const Source of [AudioScheduledSourceNode, AudioBufferSourceNode]) {
      const { start } = Source.prototype;
      Source.prototype.start = function (this: AudioBufferSourceNode, ...times: number[]) {
        log.sources++;
        return start.apply(this, times as []);
      };
    }
    const { setTargetAtTime } = AudioParam.prototype;
    AudioParam.prototype.setTargetAtTime = function (...how) {
      log.fades++;
      return setTargetAtTime.apply(this, how);
    };
    Navigator.prototype.vibrate = (pattern) => {
      log.buzzes.push([pattern].flat() as number[]);
      return true;
    };
  });

const heard = (page: Page) =>
  page.evaluate(() => {
    const { speakers, sources, fades, buzzes, ticks } = window.log;
    return { speakers: speakers.map(({ state }) => state), sources, fades, buzzes, ticks };
  });

const expectSpeaker = (page: Page, ...states: string[]) =>
  expect.poll(async () => (await heard(page)).speakers).toEqual(states);

test('the loudspeaker opens with the first tap, and every step of the game can be heard', async ({ phone }) => {
  const { page, t } = phone;
  await listen(page);
  await phone.open({ learned: true });
  expect(await heard(page)).toMatchObject({ speakers: [], sources: 0, buzzes: [] });
  await phone.tap(t.home.play);
  await expectSpeaker(page, 'running');
  await phone.tap(t.table.start);
  await page.locator('.pick-card').first().click();
  expect((await heard(page)).sources).toBe(0);

  /** Does something, and checks that it made a sound. */
  const expectSound = async (act: () => Promise<unknown>) => {
    const { sources } = await heard(page);
    await act();
    expect((await heard(page)).sources).toBeGreaterThan(sources);
  };
  await expectSound(() => phone.tap(t.pick.confirm));
  await expectSound(() => phone.wait(TIMERS.gameStart));
  // The clock can be heard for the last four seconds, until the player moves.
  await phone.wait(TIMERS.reveal + TIMERS.mark - 4.3);
  await expectSound(() => phone.wait(0.5));
  const { fades } = await heard(page);
  await expectSound(() => phone.step());
  expect((await heard(page)).fades).toBe(fades + 1);
});

test('the phone shakes for what the player did, and for nothing else', async ({ phone }) => {
  const { page } = phone;
  await listen(page);
  await phone.open({ learned: true });
  await phone.startGame();
  let felt = 0;
  const seen = new Set<string>();
  await phone.playUntil(async ({ screen, way }) => {
    if (screen === 'final') return true;
    const [word] = way ? await page.locator('.shout b').allTextContents() : [];
    const { buzzes } = await heard(page);
    if (word) {
      const [, shout, combo] = /^(.+!)(?:×(\d+))?$/.exec(word)!;
      const beats = Array.from({ length: Math.min(Number(combo), 5) * 2 - 1 }, (_, beat) => (beat % 2 ? 50 : 60));
      expect(buzzes.at(-1)).toEqual({ 'BINGO!': [80], 'RUSH!': beats, 'YO!': [400] }[shout]);
      seen.add(shout);
      felt++;
    }
    expect(buzzes).toHaveLength(felt);
    return false;
  });
  expect([...seen].sort()).toEqual(['BINGO!', 'RUSH!', 'YO!']);
});

test('switched off, the phone keeps silent and still, also after a new visit', async ({ phone }) => {
  const { page, t } = phone;
  await listen(page);
  await phone.open({ learned: true });
  await phone.startGame();
  await expectSpeaker(page, 'running');
  await phone.tap(t.play.menu);
  await page.getByRole('switch', { name: t.feel.sound }).click();
  await page.getByRole('switch', { name: t.feel.vibration }).click();
  await phone.tap(t.menu.resume);
  const { sources, buzzes } = await heard(page);
  await phone.playUntil(({ screen }) => screen === 'summary');
  expect(await heard(page)).toMatchObject({ speakers: ['suspended'], sources, buzzes });

  await page.reload();
  await expect(phone.button(t.feel.unmute)).toBeVisible();
  await phone.startGame();
  await phone.playUntil(({ screen }) => screen === 'final');
  expect(await heard(page)).toMatchObject({ speakers: [], sources: 0, buzzes: [] });

  await phone.tap(t.feel.unmute);
  await phone.tap(t.final.rematch);
  await expectSpeaker(page, 'running');
});

test('sounds freeze with the game and go on with it', async ({ phone }) => {
  const { page, t } = phone;
  await listen(page);
  await phone.open({ learned: true });
  await phone.startGame();
  await expectSpeaker(page, 'running');
  await phone.tap(t.play.scores);
  await expectSpeaker(page, 'suspended');
  await phone.tap(t.close);
  await expectSpeaker(page, 'running');

  const show = (hidden: boolean) =>
    page.evaluate((value) => {
      Object.defineProperty(document, 'hidden', { configurable: true, value });
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
  await show(true);
  await expectSpeaker(page, 'suspended');
  await show(false);
  await expect(page.getByRole('dialog', { name: t.menu.title })).toBeVisible();
  await expectSpeaker(page, 'suspended');
  await phone.tap(t.menu.resume);
  await expectSpeaker(page, 'running');
});

test('an iPhone ticks when a tap closes a line, and only then', async ({ phone }) => {
  const { page } = phone;
  await listen(page);
  // Chromium has no switches, but its labels pass a tap on in the same way.
  await page.addInitScript(() => {
    Object.defineProperty(HTMLInputElement.prototype, 'switch', { value: false });
    Reflect.deleteProperty(Navigator.prototype, 'vibrate');
    document.addEventListener(
      'pointerdown',
      ({ target }) => {
        const flip = (target as Element).closest('.tick')?.querySelector('input');
        flip?.addEventListener('click', ({ isTrusted }) => (window.log.ticks += Number(isTrusted)), { once: true });
      },
      true,
    );
  });
  await phone.open({ learned: true });
  await phone.startGame();
  let ticks = 0;
  const seen = new Set<string>();
  await phone.playUntil(async ({ screen, way }) => {
    if (screen === 'final') return true;
    const [word] = way ? await page.locator('.shout b').allTextContents() : [];
    if (word) {
      ticks++;
      seen.add(word.split('!')[0]);
    }
    expect((await heard(page)).ticks).toBe(ticks);
    return false;
  });
  expect([...seen].sort()).toEqual(['BINGO', 'RUSH', 'YO']);
});
