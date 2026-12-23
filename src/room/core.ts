import {
  awardsFor,
  boardFor,
  chooseHeld,
  commitment,
  CONFIG,
  createGame,
  endRound,
  everyoneDone,
  everyoneHolds,
  finishDraw,
  holdCard,
  markCell,
  nextDraw,
  passDraw,
  playDraw,
  roundComplete,
  startRound,
  TIMERS,
  viewFor,
} from '../engine/index.ts';
import type {
  ActionError,
  ActionResult,
  Awards,
  BotLevel,
  GameConfig,
  GameEvent,
  GameState,
  Noise,
  PlayerView,
} from '../engine/index.ts';

/*
 * One table, from choosing cards to the final scores and the next game.
 *
 * It never looks at a clock and never starts a timer. Whoever hosts it passes the time in, asks
 * `nextWake` when to call `tick` again, and sends every player their own `view`. That is why the same
 * class can run inside a phone for a solo game and on a server for friends.
 *
 * All times are in milliseconds on the host's clock.
 */

export type Seat =
  | { kind: 'human' }
  /** `persona` picks the bot's name and helmet on the screen. The room itself does not use it. */
  | { kind: 'bot'; level: BotLevel; persona: number };

export type Stage =
  /** Everyone chooses the card to keep back. */
  | 'pick'
  /** Everyone sees their cards. The first number comes in a moment. */
  | 'countdown'
  /** A number is out. */
  | 'mark'
  /** Everyone is done with the number. A short pause to enjoy the result. */
  | 'pause'
  /** Between two rounds. */
  | 'break'
  | 'finished';

export type Command =
  | { type: 'hold'; index: number }
  | { type: 'mark'; draw: number; slot: number; cell: number }
  | { type: 'pass'; draw: number }
  /** Ends the break between two rounds early, once every person has sent it. */
  | { type: 'ready' }
  | { type: 'rematch' };

export type RoomEvent =
  | GameEvent
  | { type: 'draw'; draw: number; number: number }
  /** The room moved for a player whose time was up. */
  | { type: 'timeUp'; seat: number };

export type CommandResult = { ok: true; events: RoomEvent[] } | { ok: false; error: ActionError | 'too-late' };

export interface RoomView extends PlayerView {
  stage: Stage;
  seats: readonly Seat[];
  /** Counts from 1 through the whole game. Moves carry it, so a late one never hits the next number. */
  draw: number;
  /** When this player's time is up, or when the countdown, the pause or the break is over. */
  deadline: number;
  /** Seats that asked to end the break. */
  ready: number[];
  awards: Awards | null;
  /** SHA-256 of the seed. The seed itself is only shown when the game is over. */
  commitment: string;
  seed: string | null;
}

export interface RoomOptions {
  seats: readonly Seat[];
  /** Must return a new, unpredictable seed for every game. */
  newSeed: () => string;
  noise: Noise;
  config?: GameConfig;
}

const ms = (seconds: number): number => seconds * 1000;

export class RoomCore {
  private readonly seats: readonly Seat[];
  private readonly newSeed: () => string;
  private readonly noise: Noise;
  private readonly config: GameConfig;

  private state!: GameState;
  private stage: Stage = 'pick';
  private draw = 0;
  /** When the number becomes readable. Bots start thinking, and people's time starts running, here. */
  private revealed = 0;
  /** When each seat has to be done: a bot's move, or the end of a person's time. */
  private due: number[] = [];
  /** When the countdown, the pause or the break is over. */
  private until = 0;
  private ready = new Set<number>();

  constructor({ seats, newSeed, noise, config = CONFIG }: RoomOptions, now: number) {
    this.seats = seats;
    this.newSeed = newSeed;
    this.noise = noise;
    this.config = config;
    this.newGame(now);
  }

  command(seat: number, command: Command, now: number): CommandResult {
    if (this.seats[seat]?.kind !== 'human') return { ok: false, error: 'unknown-seat' };
    switch (command.type) {
      case 'hold':
        return this.after(holdCard(this.state, seat, command.index), now);
      case 'mark':
        if (this.stage !== 'mark' || command.draw !== this.draw) return { ok: false, error: 'too-late' };
        return this.after(markCell(this.state, seat, command.slot, command.cell), now, seat);
      case 'pass':
        if (this.stage !== 'mark' || command.draw !== this.draw) return { ok: false, error: 'too-late' };
        return this.after(passDraw(this.state, seat), now);
      case 'ready':
        if (this.stage !== 'break') return { ok: false, error: 'wrong-phase' };
        this.ready.add(seat);
        return this.after({ ok: true, events: [] }, now);
      case 'rematch':
        if (this.stage !== 'finished') return { ok: false, error: 'wrong-phase' };
        this.newGame(now);
        return { ok: true, events: [] };
    }
  }

  /** Does everything that is due by now. */
  tick(now: number): RoomEvent[] {
    const events: RoomEvent[] = [];
    if (this.waiting()) {
      this.seats.forEach((_, seat) => {
        if (this.busy(seat) && this.due[seat] <= now) events.push(...this.actFor(seat));
      });
    }
    this.moveOn(now, events);
    return events;
  }

  /** When to call `tick` next. Infinity when the game is over. */
  nextWake(): number {
    if (this.stage === 'finished') return Infinity;
    if (this.waiting()) return Math.min(...this.due.filter((_, seat) => this.busy(seat)));
    return this.until;
  }

  view(seat: number): RoomView {
    const { state, stage } = this;
    return {
      ...viewFor(state, seat),
      stage,
      seats: this.seats,
      draw: this.draw,
      deadline: this.waiting() ? this.due[seat] : this.until,
      ready: [...this.ready],
      awards: stage === 'finished' ? awardsFor(state) : null,
      commitment: commitment(state.secret.seed),
      seed: stage === 'finished' ? state.secret.seed : null,
    };
  }

  private newGame(now: number): void {
    this.state = createGame(this.newSeed(), this.seats.length, this.config);
    this.stage = 'pick';
    this.draw = 0;
    this.ready.clear();
    this.seats.forEach(({ kind }, seat) => {
      this.due[seat] = now + ms(TIMERS.pick);
      if (kind === 'bot') this.actFor(seat);
    });
  }

  /** Whether the table waits for its seats now, and not for the time to pass. */
  private waiting(): boolean {
    return this.stage === 'pick' || this.stage === 'mark';
  }

  /** Whether this seat still has something to do. */
  private busy(seat: number): boolean {
    const player = this.state.players[seat];
    return this.stage === 'pick' ? player.held === null : player.status !== 'done';
  }

  /** Makes a bot's move, or fills in for a person whose time is up. */
  private actFor(seat: number): RoomEvent[] {
    const { state, noise } = this;
    const occupant = this.seats[seat];
    if (this.stage === 'pick') {
      holdCard(state, seat, chooseHeld(boardFor(state, seat), noise));
      return [];
    }
    if (occupant.kind === 'bot') return playDraw(state, seat, occupant.level, noise);
    return [{ type: 'timeUp', seat }, ...finishDraw(state, seat, noise)];
  }

  /** Finishes a command: gives time for new Wilds, then moves the table on if nobody is left to wait for. */
  private after(result: ActionResult, now: number, seat?: number): CommandResult {
    if (!result.ok) return result;
    if (seat !== undefined) {
      const wilds = result.events.filter((event) => event.type === 'line' && event.icon === 'wild').length;
      const limit = this.revealed + ms(TIMERS.maxPerDraw);
      this.due[seat] = Math.min(limit, this.due[seat] + wilds * ms(TIMERS.perWild));
    }
    const events: RoomEvent[] = [...result.events];
    this.moveOn(now, events);
    return { ok: true, events };
  }

  private moveOn(now: number, events: RoomEvent[]): void {
    const people = this.seats.flatMap(({ kind }, seat) => (kind === 'human' ? [seat] : []));
    switch (this.stage) {
      case 'pick':
        if (!everyoneHolds(this.state)) break;
        this.stage = 'countdown';
        this.until = now + ms(TIMERS.gameStart);
        break;
      case 'countdown':
        if (now >= this.until) this.startRound(now, events);
        break;
      case 'mark':
        // Bots never keep people waiting, but they do not move before the number can be read either.
        if (people.every((seat) => !this.busy(seat))) {
          this.due = this.due.map((due) => Math.min(due, Math.max(now, this.revealed)));
          this.seats.forEach((_, seat) => {
            if (this.busy(seat) && this.due[seat] <= now) events.push(...this.actFor(seat));
          });
        }
        if (everyoneDone(this.state)) {
          const best = Math.max(...this.state.players.map(({ combo }) => combo));
          const { plain, combo, bigCombo } = TIMERS.celebrate;
          this.stage = 'pause';
          this.until = Math.max(now, this.revealed) + ms(best >= 3 ? bigCombo : best === 2 ? combo : plain);
        }
        break;
      case 'pause':
        if (now < this.until) break;
        if (!roundComplete(this.state)) this.drawNumber(now, events);
        else {
          endRound(this.state);
          this.stage = this.state.phase === 'finished' ? 'finished' : 'break';
          this.until = now + ms(TIMERS.roundBreak);
        }
        break;
      case 'break':
        if (now >= this.until || people.every((seat) => this.ready.has(seat))) {
          this.ready.clear();
          this.startRound(now, events);
        }
        break;
      case 'finished':
        break;
    }
  }

  private startRound(now: number, events: RoomEvent[]): void {
    startRound(this.state);
    this.drawNumber(now, events);
  }

  private drawNumber(now: number, events: RoomEvent[]): void {
    const { min, max } = TIMERS.botThink;
    this.draw += 1;
    this.stage = 'mark';
    this.revealed = now + ms(TIMERS.reveal);
    this.due = this.seats.map(({ kind }) =>
      kind === 'human' ? this.revealed + ms(TIMERS.mark) : this.revealed + ms(min + this.noise() * (max - min)),
    );
    const dealt = nextDraw(this.state);
    events.push({ type: 'draw', draw: this.draw, number: this.state.current! }, ...dealt);
    this.moveOn(now, events);
  }
}
