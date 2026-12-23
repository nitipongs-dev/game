import { it } from 'vitest';
import { refereeGames } from './referee.ts';

// Small and large tables live in separate files so that they run at the same time.
it('700 games with 5 to 8 players follow the rules in every draw', () => refereeGames(700, 5, 8), 60_000);
