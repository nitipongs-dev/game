# BINGO RUSH YO!

A mobile party game for 2 to 8 players, online or against bots. Rules: `docs/RULES.en.md`. Plan and status: `docs/ROADMAP.md`.

## Commands

- `npm run check` runs everything below. Run it before every push.
- `npm run typecheck`, `npm test`
- `npm run sim -- --check` compares 5,000 games per table size with the approved plan (about 30 seconds)

## Code

- `src/engine/` holds the rules. It has no I/O, clock or `Math.random`: randomness comes from a seed, bot noise from a function that is passed in. Keep it that way, because browsers and servers share it.
- Every number that shapes the game is in `src/engine/config.ts`. After changing one, run the simulator and update `docs/BALANCE.md`.
- `state.secret` (the seed and the numbers still in the bag) must never reach a player or a bot. `view.ts` lists every public field by hand.
- When a rule changes, change `docs/RULES.th.md`, `docs/RULES.en.md` and `tests/engine/referee.ts` with it. The referee is a second implementation of the rules, so write its change from the rule text, not from the engine code.

## Working agreements

- Work on one phase at a time, on its own branch. After a phase, stop, report the results, and wait for the owner's OK before merging to `main` or starting the next one. Do not open pull requests unless asked.
- This repository is public. Never commit secrets, personal data or company names, and read the diff before every push.
- Documents are in Thai with English technical terms. Code and comments are in English.
- Words, art and sounds are our own. Do not copy or mention other games.
- This is not a gambling product: no money, prizes, coins, chips or casino style, and no ads.
