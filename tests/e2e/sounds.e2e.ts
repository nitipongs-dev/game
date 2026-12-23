import { TIMERS } from '../../src/engine/index.ts';
import type { Sound } from '../../src/web/sound/car.ts';
import { RATE, record } from '../../tools/studio.ts';
import type { Take } from '../../tools/studio.ts';
import { expect, test } from './phone.ts';

const { celebrate, reveal } = TIMERS;

/** Every sound, and the seconds that the game leaves for it. */
const SOUNDS: Record<string, [Sound, number]> = {
  lights: [{ name: 'lights' }, TIMERS.gameStart],
  launch: [{ name: 'launch' }, reveal],
  flyby: [{ name: 'flyby', car: 0 }, reveal],
  shift: [{ name: 'shift' }, celebrate.plain],
  hurry: [{ name: 'hurry', left: 4 }, 4],
  stall: [{ name: 'stall' }, celebrate.plain],
  bingo: [{ name: 'gears', from: 1, to: 1 }, celebrate.plain],
  rush2: [{ name: 'gears', from: 1, to: 2 }, celebrate.combo],
  rush3: [{ name: 'gears', from: 1, to: 3 }, celebrate.bigCombo],
  rush9: [{ name: 'gears', from: 7, to: 9 }, celebrate.bigCombo],
  yo: [{ name: 'yo' }, celebrate.combo],
  finish: [{ name: 'finish' }, Infinity],
};

test.describe('the sounds', () => {
  let takes: Record<string, Take>;
  test.beforeAll(async ({ browser }) => {
    const page = await browser.newPage();
    const list = await record(page, Object.values(SOUNDS).map(([sound]) => sound));
    takes = Object.fromEntries(Object.keys(SOUNDS).map((name, index) => [name, list[index]]));
    await page.close();
  });

  test('never crackle, and are over before the game goes on', () => {
    for (const [name, [, room]] of Object.entries(SOUNDS)) {
      const { peak, fadedAt } = takes[name];
      expect(peak, name).toBeGreaterThan(0.2);
      expect(peak, name).toBeLessThan(1);
      expect(fadedAt, name).toBeLessThanOrEqual(room);
    }
  });

  test('get louder with what happens, and leave room to think', () => {
    const loudness = (name: string) => takes[name].loudness;
    const order = ['flyby', 'bingo', 'rush2', 'rush3', 'yo'];
    for (let i = 1; i < order.length; i++) {
      expect(loudness(order[i]), order.join(' < ')).toBeGreaterThan(loudness(order[i - 1]));
    }
    for (const quiet of ['shift', 'hurry', 'flyby']) expect(loudness(quiet), quiet).toBeLessThan(loudness('bingo') - 2);
  });

  test('can be heard on a phone, whose loudspeaker has no bass', () => {
    for (const name of Object.keys(SOUNDS)) expect(takes[name].onPhone, name).toBeGreaterThan(0.5);
  });

  test('climb with every line of a combo', () => {
    /** The strongest tone between two moments. */
    const note = (name: string, from: number, to: number) => {
      const bytes = Buffer.from(takes[name].samples, 'base64');
      const wave = Array.from({ length: Math.round((to - from) * RATE) }, (_, i) =>
        bytes.readInt16LE((Math.round(from * RATE) + i) * 4),
      );
      let best = { hz: 0, power: 0 };
      for (let hz = 700; hz <= 1900; hz += 10) {
        let [real, imaginary] = [0, 0];
        wave.forEach((sample, i) => {
          real += sample * Math.cos((2 * Math.PI * hz * i) / RATE);
          imaginary += sample * Math.sin((2 * Math.PI * hz * i) / RATE);
        });
        const power = real ** 2 + imaginary ** 2;
        if (power > best.power) best = { hz, power };
      }
      return best.hz;
    };
    const top = [note('bingo', 0.4, 0.54), note('rush2', 0.76, 0.9), note('rush3', 1.12, 1.26)];
    expect(top).toEqual([...top].sort((a, b) => a - b));
    expect(new Set(top).size).toBe(3);
  });
});
