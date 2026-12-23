import { it } from 'vitest';
import { refereeGames } from './referee.ts';

// Small and large tables live in separate files so that they run at the same time.
it('1,500 games with 2 to 4 players follow the rules in every draw', () => refereeGames(1500, 2, 4), 60_000);
