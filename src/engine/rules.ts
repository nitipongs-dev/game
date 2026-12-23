import { CELLS, createCard, createDeck, isFull, isLineClosed, isMarked, LINES_THROUGH, withMark } from './cards.ts';
import type { Card } from './cards.ts';
import { CONFIG } from './config.ts';
import type { GameConfig } from './config.ts';
import { emptyScore, scoreFullCard, scoreGem, scoreLine, standings } from './scoring.ts';
import type { ActionError, ActionResult, GameEvent, GameState, MarkSource, MoveOption, PlayerState } from './types.ts';

/*
 * The life of a game:
 *   createGame -> holdCard (every seat) -> startRound -> nextDraw -> markCell / passDraw (every seat)
 *   -> nextDraw ... -> endRound -> startRound ... -> endRound -> finished
 *
 * Moves made by players return an ActionResult, because a phone can send anything.
 * Steps made by the room throw when called at the wrong time, because that is a bug.
 */

const fail = (error: ActionError): ActionResult => ({ ok: false, error });

function dealCard(seed: string, player: PlayerState, config: GameConfig): Card {
  return createCard(seed, player.seat, player.dealt++, config);
}

/** `seed` must be unpredictable in online games. The whole game follows from it. */
export function createGame(seed: string, seats: number, config: GameConfig = CONFIG): GameState {
  if (!Number.isInteger(seats) || seats < config.minSeats || seats > config.maxSeats) {
    throw new RangeError(`A game needs ${config.minSeats} to ${config.maxSeats} seats, not ${seats}`);
  }
  const players = Array.from({ length: seats }, (_, seat) => {
    const player: PlayerState = {
      seat,
      hand: [],
      cards: [],
      held: null,
      dealt: 0,
      tokens: config.startTokens,
      pendingWilds: 0,
      combo: 0,
      status: 'done',
      score: emptyScore(),
    };
    for (let i = 0; i <= config.cardsInPlay; i++) player.hand.push(dealCard(seed, player, config));
    return player;
  });
  return {
    config,
    phase: 'pick',
    round: 0,
    drawInRound: 0,
    current: null,
    drawn: [],
    players,
    roundRanks: [],
    secret: { seed, deck: [] },
  };
}

/** Keeps one starting card back for later and puts the others in play. */
export function holdCard(state: GameState, seat: number, index: number): ActionResult {
  const player = state.players[seat];
  if (!player) return fail('unknown-seat');
  if (state.phase !== 'pick') return fail('wrong-phase');
  if (player.hand.length === 0) return fail('already-done');
  if (!player.hand[index]) return fail('illegal-move');
  player.held = player.hand[index];
  player.cards = player.hand.filter((_, i) => i !== index);
  player.hand = [];
  return { ok: true, events: [] };
}

export const everyoneHolds = (state: GameState): boolean => state.players.every((player) => player.held !== null);

/** Fills a fresh bag and opens the next round. Cards and tokens carry over. */
export function startRound(state: GameState): void {
  if (state.phase === 'pick') {
    if (!everyoneHolds(state)) throw new Error('Every seat must hold a card before the first round');
  } else if (state.phase === 'roundEnd') {
    state.round += 1;
  } else {
    throw new Error(`Cannot start a round in phase "${state.phase}"`);
  }
  state.phase = 'draw';
  state.drawInRound = 0;
  state.current = null;
  state.drawn = [];
  state.secret.deck = createDeck(state.secret.seed, state.round, state.config);
  for (const player of state.players) player.score.rounds.push(0);
}

export const everyoneDone = (state: GameState): boolean => state.players.every((player) => player.status === 'done');

export const roundComplete = (state: GameState): boolean =>
  state.phase === 'draw' && state.drawInRound === state.config.drawsPerRound && everyoneDone(state);

/** Draws a number. A seat that cannot use it gets a ±1 token instead. */
export function nextDraw(state: GameState): GameEvent[] {
  if (state.phase !== 'draw' || !everyoneDone(state) || state.drawInRound === state.config.drawsPerRound) {
    throw new Error('The current draw or round is not ready to move on');
  }
  state.current = state.secret.deck[state.drawInRound];
  state.drawInRound += 1;
  state.drawn.push(state.current);
  const events: GameEvent[] = [];
  for (const player of state.players) {
    player.combo = 0;
    player.pendingWilds = 0;
    player.status = 'choosing';
    if (moveOptions(state, player).length === 0) {
      player.status = 'done';
      gainToken(player, state.config);
      events.push({ type: 'freeToken', seat: player.seat });
    }
  }
  return events;
}

/** Closes the round. The last round finishes the game. */
export function endRound(state: GameState): void {
  if (!roundComplete(state)) throw new Error('The round is not complete');
  const ranks: number[] = [];
  for (const { seat, rank } of standings(state)) ranks[seat] = rank;
  state.roundRanks.push(ranks);
  state.current = null;
  state.phase = state.round + 1 === state.config.rounds ? 'finished' : 'roundEnd';
}

/** Every cell the player may mark right now. */
export function moveOptions(state: GameState, player: PlayerState): MoveOption[] {
  const { current } = state;
  if (state.phase !== 'draw' || current === null || player.status === 'done') return [];
  const options: MoveOption[] = [];
  player.cards.forEach((card, slot) => {
    for (let cell = 0; cell < CELLS; cell++) {
      if (isMarked(card.marked, cell)) continue;
      const distance = Math.abs(card.numbers[cell] - current);
      if (player.status === 'wild' || distance === 0) options.push({ slot, cell, tokens: 0 });
      else if (distance === 1 && player.tokens > 0) options.push({ slot, cell, tokens: 1 });
    }
  });
  return options;
}

export function markCell(state: GameState, seat: number, slot: number, cell: number): ActionResult {
  const player = state.players[seat];
  if (!player) return fail('unknown-seat');
  if (state.phase !== 'draw' || state.current === null) return fail('wrong-phase');
  if (player.status === 'done') return fail('already-done');
  const move = moveOptions(state, player).find((option) => option.slot === slot && option.cell === cell);
  if (!move) return fail('illegal-move');

  const events: GameEvent[] = [];
  if (player.status === 'wild') {
    player.pendingWilds -= 1;
    applyMark(state, player, move, 'wild', events);
  } else {
    player.tokens -= move.tokens;
    applyMark(state, player, move, move.tokens ? 'shift' : 'number', events);
  }
  player.status = player.pendingWilds > 0 ? 'wild' : 'done';
  return { ok: true, events };
}

/** Skips the draw. Only allowed when every possible move would spend a ±1 token. */
export function passDraw(state: GameState, seat: number): ActionResult {
  const player = state.players[seat];
  if (!player) return fail('unknown-seat');
  if (state.phase !== 'draw' || state.current === null) return fail('wrong-phase');
  if (player.status === 'done') return fail('already-done');
  if (player.status === 'wild') return fail('illegal-move');
  if (moveOptions(state, player).some((option) => option.tokens === 0)) return fail('illegal-move');
  player.status = 'done';
  return { ok: true, events: [{ type: 'pass', seat }] };
}

function applyMark(
  state: GameState,
  player: PlayerState,
  { slot, cell }: MoveOption,
  source: MarkSource,
  events: GameEvent[],
): void {
  const { config } = state;
  const { seat, score } = player;
  const card = player.cards[slot];
  card.marked = withMark(card.marked, cell);
  events.push({ type: 'mark', seat, slot, cell, source });

  // A cell is marked only once, so each line can close, and pay, only once.
  for (const line of LINES_THROUGH[cell]) {
    if (!isLineClosed(card.marked, line)) continue;
    player.combo += 1;
    const icon = card.icons[line];
    const points = scoreLine(score, player.combo, config);
    if (icon === 'wild') player.pendingWilds += 1;
    else if (icon === 'shift') gainToken(player, config);
    else if (icon === 'gem') scoreGem(score, config);
    events.push({ type: 'line', seat, slot, line, combo: player.combo, points, icon });
  }

  if (isFull(card.marked)) {
    const points = scoreFullCard(score, config);
    const next = player.held ?? dealCard(state.secret.seed, player, config);
    player.held = null;
    player.cards[slot] = next;
    events.push({ type: 'fullCard', seat, slot, points, nextCardId: next.id });
  }
}

function gainToken(player: PlayerState, config: GameConfig): void {
  player.tokens = Math.min(config.maxTokens, player.tokens + 1);
}
