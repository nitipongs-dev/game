import { limiter, perform } from './car.ts';
import type { Sound } from './car.ts';

declare global {
  interface Navigator {
    /** Only in Safari, and in the windows that other iPhone apps open for a link. */
    audioSession?: { type: 'auto' | 'playback' };
  }
}

const NOTHING = () => {};

/**
 * An iPhone takes the sounds of a page for background noise and drops them in silent mode. Playback is always
 * heard, and stops the music of other apps. So this is only for players who said that they want to hear the game.
 */
function insist(on: boolean): void {
  if (navigator.audioSession) navigator.audioSession.type = on ? 'playback' : 'auto';
}

/** The phone's loudspeaker. Phones allow sound only after a tap, so nothing is set up before the first one. */
export class Speaker {
  /** Sounds that the phone was given since the page was opened. */
  played = 0;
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
    if (!on) {
      this.cut();
      insist(false);
    }
    this.settle();
  }

  /**
   * Switches the sound on and lets a car answer, so that the player knows at once whether the phone can be heard.
   * Works only during a tap. It is heard in a paused game too: the sounds that were frozen there ended when the
   * switch went off, and the game plays nothing until it goes on.
   */
  start(): void {
    this.wanted = true;
    this.held = false;
    this.wake();
    this.ctx?.resume().then(() => this.play({ name: 'launch' }), NOTHING);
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
    this.played++;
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
    if (this.wanted && 'AudioContext' in window) {
      insist(true);
      this.ctx ??= new AudioContext();
      this.desk ??= limiter(this.ctx);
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
