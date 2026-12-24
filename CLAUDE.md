# BINGO RUSH YO!

A mobile party game for 2 to 8 players, online or against bots. Rules: `docs/RULES.en.md`. Plan and status: `docs/ROADMAP.md`.

## Commands

- `npm run dev` opens the game in a browser.
- `npm run check` runs everything below. Run it before every push.
- `npm run typecheck`, `npm test`
- `npm run sim -- --check` compares 5,000 games per table size with the approved plan (about 30 seconds)
- `npm run e2e` builds the site and plays it in Chromium on five phone sizes and in both languages (about a minute)
- `npm run images` redraws `public/` from the logo. Run it after changing the logo, a colour or the tagline.
- `npm run sounds` saves every sound as a WAV file and prints its length, peak and loudness. Run it after changing a sound, and have a person listen: the tests only know that it is not broken.

## Code

- `src/engine/` holds the rules. It has no I/O, clock or `Math.random`: randomness comes from a seed, bot noise from a function that is passed in. Keep it that way, because browsers and servers share it.
- Every number that shapes the game is in `src/engine/config.ts`. After changing one, run the simulator and update `docs/BALANCE.md`.
- `src/room/core.ts` runs one table. It is told the time and never starts a timer, so that the phone and, from Phase 3, a server can host the same class.
- `src/web/` is the site. The name of the game is only in `brand.ts`. Every word a player reads is in `text/`, in Thai and English, except names that are the same in both, such as BINGO!, Wild, Chain or Champion.
- Sounds are made in `src/web/sound/car.ts`, not loaded from files. `src/web/cues.ts` decides which event is heard and felt: only the player's own, apart from the start, a new number and the end. A sound must end within the pause that `TIMERS.celebrate` leaves for it.
- Nothing may be heard before the player has asked for sound, in `SoundQuestion.tsx` or with a switch, because that choice also overrides the silent mode of an iPhone.
- Every screen has to fit without scrolling from 360×560 to 430×932, and cells are at least 44px. `tests/e2e/screens.e2e.ts` checks it.
- `state.secret` (the seed and the numbers still in the bag) must never reach a player or a bot. `view.ts` lists every public field by hand.
- When a rule changes, change `docs/RULES.th.md`, `docs/RULES.en.md` and `tests/engine/referee.ts` with it. The referee is a second implementation of the rules, so write its change from the rule text, not from the engine code.

## Working agreements

- Work on one phase at a time, on its own branch. After a phase, stop, report the results, and wait for the owner's OK before merging to `main` or starting the next one. Do not open pull requests unless asked.
- This repository is public. Never commit secrets, personal data or company names, and read the diff before every push.
- Documents are in Thai with English technical terms. Code and comments are in English.
- Words, art and sounds are our own. Do not copy or mention other games.
- This is not a gambling product: no money, prizes, coins, chips or casino style, and no ads.
