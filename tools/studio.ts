/** Renders the game's sounds in a browser, faster than they play, so that they can be measured and saved. */
import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { transformWithOxc } from 'vite';
import type { Sound } from '../src/web/sound/car.ts';

export interface Take {
  /** How long the sound says it takes. */
  seconds: number;
  /** When it has really died away. */
  fadedAt: number;
  /** The highest sample. From 1 on, it crackles. */
  peak: number;
  /** The loudest tenth of a second on a phone, whose loudspeaker has no bass, in decibels. */
  loudness: number;
  /** How much of the sound a phone can play, from 0 to 1. */
  onPhone: number;
  /** Stereo, 16 bits, as base64. */
  samples: string;
}

export const RATE = 44100;

/** `page` has to be empty: the page of the game does not let foreign scripts in. */
export async function record(page: Page, sounds: readonly Sound[]): Promise<Take[]> {
  const file = new URL('../src/web/sound/car.ts', import.meta.url).pathname;
  const { code } = await transformWithOxc(readFileSync(file, 'utf8'), file);
  return page.evaluate(
    async ({ code, sounds, RATE }) => {
      const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
      const { limiter, perform } = (await import(url)) as typeof import('../src/web/sound/car.ts');
      const TAIL = 0.6;

      const render = async (sound: Sound, phone: boolean) => {
        const probe = new OfflineAudioContext(2, RATE, RATE);
        const seconds = perform(sound, probe, probe.destination, 0);
        const ctx = new OfflineAudioContext(2, Math.ceil((seconds + TAIL) * RATE), RATE);
        const desk = limiter(ctx);
        if (phone) {
          desk.disconnect();
          // Falls off below 550 Hz without a bump, like the small loudspeaker of a phone.
          const small = { type: 'highpass', frequency: 550, Q: -3 } as const;
          desk
            .connect(new BiquadFilterNode(ctx, small))
            .connect(new BiquadFilterNode(ctx, small))
            .connect(ctx.destination);
        }
        perform(sound, ctx, desk, 0);
        const buffer = await ctx.startRendering();
        return { seconds, sides: [buffer.getChannelData(0), buffer.getChannelData(1)] };
      };
      const energy = (sides: Float32Array[], from = 0, to = sides[0].length) => {
        let sum = 0;
        for (const side of sides) for (let i = from; i < to; i++) sum += (side[i] ?? 0) ** 2;
        return sum;
      };

      const takes = [];
      for (const sound of sounds) {
        const { seconds, sides } = await render(sound, false);
        const phone = await render(sound, true);
        const [left, right] = sides;
        const pcm = new Int16Array(left.length * 2);
        let peak = 0;
        let last = 0;
        for (let i = 0; i < left.length; i++) {
          const high = Math.max(Math.abs(left[i]), Math.abs(right[i]));
          peak = Math.max(peak, high);
          if (high > 0.003) last = i;
          pcm[2 * i] = Math.max(-1, Math.min(1, left[i])) * 32767;
          pcm[2 * i + 1] = Math.max(-1, Math.min(1, right[i])) * 32767;
        }
        const window = RATE / 10;
        let loudest = 0;
        for (let from = 0; from < left.length; from += window / 4) {
          loudest = Math.max(loudest, energy(phone.sides, from, from + window));
        }
        const bytes = new Uint8Array(pcm.buffer);
        let text = '';
        for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
        takes.push({
          seconds,
          fadedAt: last / RATE,
          peak,
          loudness: 10 * Math.log10(loudest / window / 2),
          onPhone: energy(phone.sides) / energy(sides),
          samples: btoa(text),
        });
      }
      return takes;
    },
    { code, sounds: [...sounds], RATE },
  );
}
