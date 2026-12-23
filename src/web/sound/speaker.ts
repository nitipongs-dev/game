import { limiter, perform } from './car.ts';
import type { Sound } from './car.ts';

const NOTHING = () => {};

/** The phone's loudspeaker. Phones allow sound only after a tap, so nothing is set up before the first one. */
export class Speaker {
  private ctx: AudioContext | null = null;
  private desk: AudioNode | null = null;
  /** Everything that plays now goes through here. */
  private track: GainNode | null = null;
  private wanted = false;
  private held = false;

  /** Listens for taps and for the phone showing another app. Returns how to stop listening. */
  attach(): () => void {
    const wake = () => this.wake();
    const settle = () => this.settle();
    document.addEventListener('click', wake, true);
    document.addEventListener('visibilitychange', settle);
    return () => {
      document.removeEventListener('click', wake, true);
      document.removeEventListener('visibilitychange', settle);
    };
  }

  /** Whether the player wants to hear anything. */
  turn(on: boolean): void {
    this.wanted = on;
    if (!on) this.cut();
    this.settle();
  }

  /** Freezes every sound where it is while the game is paused. */
  hold(held: boolean): void {
    this.held = held;
    this.settle();
  }

  /** Plays a sound and returns how to end it early. */
  play(sound: Sound): () => void {
    const { ctx } = this;
    // Whatever cannot be heard now would pile up and burst out later.
    if (ctx?.state !== 'running' || !this.open) return NOTHING;
    if (!this.track) {
      this.track = new GainNode(ctx);
      this.track.connect(this.desk!);
    }
    const level = new GainNode(ctx);
    level.connect(this.track);
    perform(sound, ctx, level, ctx.currentTime + 0.01);
    return () => level.gain.setTargetAtTime(0, ctx.currentTime, 0.015);
  }

  /** Ends whatever is playing, softly if it can be heard. */
  hush(): void {
    if (this.ctx?.state !== 'running') this.cut();
    this.track?.gain.setTargetAtTime(0, this.ctx!.currentTime, 0.03);
    this.track = null;
  }

  private get open(): boolean {
    return this.wanted && !this.held && !document.hidden;
  }

  private cut(): void {
    this.track?.disconnect();
    this.track = null;
  }

  /** Opens the loudspeaker, or brings it back after a phone call. Works only during a tap. */
  private wake(): void {
    if (this.wanted && !this.ctx && 'AudioContext' in window) {
      this.ctx = new AudioContext();
      this.desk = limiter(this.ctx);
    }
    this.settle();
  }

  private settle(): void {
    const { ctx, open } = this;
    if (!ctx) return;
    // The phone may refuse, and then the next tap asks again.
    if (open && ctx.state !== 'running') ctx.resume().catch(NOTHING);
    if (!open && ctx.state !== 'suspended') ctx.suspend().catch(NOTHING);
  }
}
