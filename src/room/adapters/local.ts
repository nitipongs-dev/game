import type { Noise } from '../../engine/index.ts';
import { RoomCore } from '../core.ts';
import type { Command, RoomEvent, RoomView, Seat } from '../core.ts';

export type BotSeat = Extract<Seat, { kind: 'bot' }>;

/** What a screen needs to draw the room. `events` led to this view; `step` tells two updates apart. */
export interface RoomSnapshot {
  view: RoomView;
  events: readonly RoomEvent[];
  step: number;
  paused: boolean;
}

/** 128 random bits from the browser's cryptographic generator. */
export function secureSeed(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** Runs a room inside the phone, for one person in seat 0 and any number of bots. It can be paused. */
export class LocalRoom {
  private readonly core: RoomCore;
  private readonly listeners = new Set<() => void>();
  private snapshot: RoomSnapshot;
  private timer: ReturnType<typeof setTimeout> | undefined;
  /** How long the game has been paused so far. */
  private lost = 0;
  private pausedAt: number | null = null;

  constructor(bots: readonly BotSeat[], noise: Noise = Math.random) {
    this.core = new RoomCore({ seats: [{ kind: 'human' }, ...bots], newSeed: secureSeed, noise }, this.now());
    this.snapshot = { view: this.core.view(0), events: [], step: 0, paused: false };
    this.schedule();
  }

  /** The room's clock. It stands still while the game is paused. */
  now(): number {
    return (this.pausedAt ?? performance.now()) - this.lost;
  }

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  readonly getSnapshot = (): RoomSnapshot => this.snapshot;

  /** Returns whether the room accepted the command. */
  send(command: Command): boolean {
    if (this.pausedAt !== null) return false;
    const result = this.core.command(0, command, this.now());
    if (result.ok) this.publish(result.events);
    return result.ok;
  }

  pause(): void {
    if (this.pausedAt !== null) return;
    this.pausedAt = performance.now();
    clearTimeout(this.timer);
    this.publish([]);
  }

  resume(): void {
    if (this.pausedAt === null) return;
    this.lost += performance.now() - this.pausedAt;
    this.pausedAt = null;
    this.publish([]);
  }

  close(): void {
    clearTimeout(this.timer);
    this.listeners.clear();
  }

  private publish(events: RoomEvent[]): void {
    this.snapshot = {
      view: this.core.view(0),
      events,
      step: this.snapshot.step + 1,
      paused: this.pausedAt !== null,
    };
    this.schedule();
    for (const listener of this.listeners) listener();
  }

  private schedule(): void {
    clearTimeout(this.timer);
    const wait = this.core.nextWake() - this.now();
    if (this.pausedAt !== null || wait === Infinity) return;
    this.timer = setTimeout(() => this.publish(this.core.tick(this.now())), Math.max(0, wait));
  }
}
