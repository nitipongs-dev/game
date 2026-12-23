import { afterEach, describe, expect, it, vi } from 'vitest';
import { load } from '../../src/web/saved.ts';

function loadFrom(stored: string | null, languages = ['en-GB'], timeZone = 'Europe/London') {
  vi.stubGlobal('localStorage', { getItem: () => stored });
  vi.stubGlobal('navigator', { languages });
  vi.spyOn(Intl, 'DateTimeFormat').mockReturnValue({ resolvedOptions: () => ({ timeZone }) } as never);
  return load();
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const newcomer = loadFrom(null);

describe('what the phone remembers', () => {
  it('gives a newcomer three easy bots and the tutorial', () => {
    expect(newcomer).toMatchObject({ learned: false, games: 0 });
    expect(newcomer.bots.map(({ level }) => level)).toEqual(['easy', 'easy', 'easy']);
  });

  it('speaks Thai on a Thai phone and on any phone in Thailand', () => {
    expect(loadFrom(null).lang).toBe('en');
    expect(loadFrom(null, ['en-US', 'th-TH']).lang).toBe('th');
    expect(loadFrom(null, ['en-US'], 'Asia/Bangkok').lang).toBe('th');
  });

  it('brings back what was saved', () => {
    const saved = { lang: 'th', bots: [{ kind: 'bot', level: 'hard', persona: 6 }], learned: true, games: 12 };
    expect(loadFrom(JSON.stringify(saved))).toEqual(saved);
  });

  it.each([
    ['text that is not JSON', '{"lang":'],
    ['a value of another kind', 'null'],
    ['no bots', '{"bots":[]}'],
    ['too many bots', JSON.stringify({ bots: Array(8).fill({ kind: 'bot', level: 'easy', persona: 0 }) })],
    ['a bot that does not exist', '{"bots":[{"kind":"bot","level":"easy","persona":7}]}'],
    ['an unknown level', '{"bots":[{"kind":"bot","level":"expert","persona":1}]}'],
    ['an empty seat', '{"bots":[null]}'],
    ['odd values everywhere', '{"lang":"xx","learned":"yes","games":"many","bots":7}'],
  ])('falls back to a fresh start when it finds %s', (_, stored) => {
    expect(loadFrom(stored)).toEqual(newcomer);
  });

  it('works without any storage', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked');
      },
    });
    expect(load().bots).toHaveLength(3);
  });
});
