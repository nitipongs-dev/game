import { useEffect, useEffectEvent, useState } from 'react';
import type { LocalRoom } from '../room/adapters/local.ts';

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
