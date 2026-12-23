import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { RefObject } from 'react';
import type { LocalRoom } from '../room/adapters/local.ts';
import type { Shout } from './turn.ts';

/** The room's clock, read ten times per second while `running`. */
export function useRoomClock(room: LocalRoom, running: boolean): number {
  const [now, setNow] = useState(() => room.now());
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setNow(room.now()), 100);
    return () => clearInterval(timer);
  }, [room, running]);
  return now;
}

/** Shakes an element with every shout on it, much harder for a full card. `beat` changes with every shout. */
export function useShake<T extends HTMLElement>(shout: Shout | undefined, beat: number): RefObject<T | null> {
  const box = useRef<T>(null);
  const shake = useEffectEvent(() => {
    if (!shout || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const { pixels, swings, duration } =
      shout.word === 'YO!' ? { pixels: 8, swings: 9, duration: 560 } : { pixels: 3, swings: 5, duration: 300 };
    const frames = Array.from({ length: swings + 1 }, (_, swing) => {
      const left = pixels * (1 - swing / swings) * (swing % 2 === 0 ? 1 : -1);
      return { transform: `translate(${left}px, ${left / 3}px) rotate(${left / 4}deg)` };
    });
    box.current!.animate([{ transform: 'none' }, ...frames], duration);
  });
  useEffect(() => shake(), [beat]);
  return box;
}

const IN_APP = 'in-app';

/** Sends the phone's back button and back swipe to `onBack`, so that one press never throws a game away. */
export function useBackButton(active: boolean, onBack: () => void): void {
  const goBack = useEffectEvent(onBack);
  useEffect(() => {
    if (!active) return;
    const hold = () => {
      if (history.state !== IN_APP) history.pushState(IN_APP, '');
    };
    const onPop = () => {
      hold();
      goBack();
    };
    hold();
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [active]);
}

/** Keeps the screen on. Phones that cannot do this simply dim as usual. */
export function useWakeLock(): void {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    let closed = false;
    const ask = async () => {
      if (document.hidden || !('wakeLock' in navigator)) return;
      try {
        const granted = await navigator.wakeLock.request('screen');
        if (closed) await granted.release();
        else lock = granted;
      } catch {
        // The phone refused, for example because its battery is low.
      }
    };
    void ask();
    document.addEventListener('visibilitychange', ask);
    return () => {
      closed = true;
      document.removeEventListener('visibilitychange', ask);
      void lock?.release();
    };
  }, []);
}
