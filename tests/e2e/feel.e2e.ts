import type { Page } from '@playwright/test';
import { TIMERS } from '../../src/engine/index.ts';
import { expect, test } from './phone.ts';

test.use({ viewport: { width: 390, height: 664 } });

/** What the page asked of the loudspeaker and of the motor. */
interface Log {
  speakers: AudioContext[];
  /** What an iPhone takes the sounds for, and the event that was being handled, when each loudspeaker was opened. */
  openings: { session?: string; during?: string }[];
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
    const log: Log = { speakers: [], openings: [], sources: 0, fades: 0, buzzes: [], ticks: 0 };
    window.log = log;
    window.AudioContext = class extends AudioContext {
      constructor() {
        super();
        log.speakers.push(this);
        log.openings.push({ session: navigator.audioSession?.type, during: window.event?.type });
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

/** Chromium cannot tell sounds apart the way an iPhone does. Has to come before the game opens. */
const actAsIPhone = (page: Page) =>
  page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'audioSession', { value: { type: 'auto' } }));

const heard = (page: Page) =>
  page.evaluate(() => {
    const { speakers, openings, sources, fades, buzzes, ticks } = window.log;
    return {
      speakers: speakers.map(({ state }) => state),
      openings,
      session: navigator.audioSession?.type,
      sources,
      fades,
      buzzes,
      ticks,
    };
  });

const expectSpeaker = (page: Page, ...states: string[]) =>
  expect.poll(async () => (await heard(page)).speakers).toEqual(states);

/** Does something, and waits until it made a sound. */
const expectCar = async (page: Page, act: () => Promise<unknown>) => {
  const { sources } = await heard(page);
  await act();
  await expect.poll(async () => (await heard(page)).sources).toBeGreaterThan(sources);
};

for (const { name, userAgent, session } of [
  {
    name: 'an iPhone',
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 26_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari Line/16.0.0',
    session: 'playback',
  },
  {
    name: 'an Android phone',
    userAgent:
      'Mozilla/5.0 (Linux; Android 16; K; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/145.0.0.0 Mobile Safari/537.36 Line/16.0.0/IAB',
    session: undefined,
  },
]) {
  test.describe(`a link opened inside LINE on ${name}`, () => {
    test.use({ userAgent });

    test('a newcomer hears a car with the very tap that asks for sound', async ({ phone }) => {
      const { page, t } = phone;
      await listen(page);
      if (session) await actAsIPhone(page);
      await phone.open();
      await phone.tap(t.home.play);
      await expect(page.getByRole('dialog', { name: t.sound.title })).toBeVisible();
      // Nobody has said yet that the phone may be loud.
      expect(await heard(page)).toMatchObject({ speakers: [], sources: 0 });

      await expectCar(page, () => phone.tap(t.sound.on));
      expect(await heard(page)).toMatchObject({ speakers: ['running'], openings: [{ session, during: 'click' }] });
      await expectCar(page, () => page.locator('.tutorial-card .cell').nth(3).click());
    });
  });
}

test('a newcomer who asks for silence gets it, and is not asked again', async ({ phone }) => {
  const { page, t } = phone;
  await listen(page);
  await actAsIPhone(page);
  await phone.open();
  await phone.tap(t.home.play);
  await phone.tap(t.sound.off);
  await phone.tap(t.tutorial.skip);
  await phone.startGameFromTable();
  await phone.playUntil(({ screen }) => screen === 'final');
  expect(await heard(page)).toMatchObject({ speakers: [], session: 'auto', sources: 0 });

  await page.reload();
  await phone.tap(t.home.play);
  await expect(page.getByRole('heading', { name: t.table.title })).toBeVisible();
});

test('the question can be closed, and waits for the next try', async ({ phone }) => {
  const { page, t } = phone;
  await listen(page);
  await phone.open();
  const question = page.getByRole('dialog', { name: t.sound.title });
  for (const close of [() => phone.tap(t.close), () => page.goBack()]) {
    await phone.tap(t.home.play);
    await expect(question).toBeVisible();
    await close();
    await expect(question).toHaveCount(0);
  }
  await phone.tap(t.home.play);
  await phone.tap(t.sound.on);
  await expect(page.getByText(t.tutorial.steps.mark.text)).toBeVisible();
  await expectSpeaker(page, 'running');
});

test('players of version 0.3.0 are asked once', async ({ phone }) => {
  const { page, t } = phone;
  await phone.open({ learned: true, games: 3, sound: true, vibration: true });
  await phone.tap(t.home.play);
  await phone.tap(t.sound.on);
  const table = page.getByRole('heading', { name: t.table.title });
  await expect(table).toBeVisible();
  await page.reload();
  await phone.tap(t.home.play);
  await expect(table).toBeVisible();
});

test('players who had switched the sound off are not asked, and a car answers when they switch it on', async ({ phone }) => {
  const { page, t } = phone;
  await listen(page);
  await actAsIPhone(page);
  await phone.open({ learned: true, games: 3, sound: false, vibration: true });
  await phone.startGame();
  await phone.tap(t.play.menu);
  expect(await heard(page)).toMatchObject({ speakers: [], session: 'auto' });

  // The game is paused, but the player wants to know now.
  const flip = page.getByRole('switch', { name: t.feel.sound });
  await expectCar(page, () => flip.click());
  expect(await heard(page)).toMatchObject({ speakers: ['running'], session: 'playback' });
  await flip.click();
  await expectSpeaker(page, 'suspended');
  expect(await heard(page)).toMatchObject({ session: 'auto' });
  await expectCar(page, () => flip.click());
  await phone.tap(t.menu.resume);
  await expectCar(page, () => phone.step());
  expect(await heard(page)).toMatchObject({ speakers: ['running'], session: 'playback' });
});

test('the loudspeaker opens with the first tap, and every step of the game can be heard', async ({ phone }) => {
  const { page, t } = phone;
  await listen(page);
  await phone.open({ learned: true, asked: true });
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
  await phone.open({ learned: true, asked: true });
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
  await phone.open({ learned: true, asked: true });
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
  await phone.open({ learned: true, asked: true });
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
  await phone.open({ learned: true, asked: true });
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
