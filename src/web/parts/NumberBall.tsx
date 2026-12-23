import { HURRY } from '../cues.ts';
import { useLanguage } from '../text/index.ts';

interface Props {
  number: number;
  /** Seconds left to move, or null when the player is done. */
  left: number | null;
  /** Seconds that fill the whole ring. */
  full: number;
}

/** The number everyone plays, like the number plate of a racing car, with the time running around it. */
export function NumberBall({ number, left, full }: Props) {
  const { t } = useLanguage();
  const share = Math.min(1, (left ?? 0) / full);
  return (
    <div className={`ball ${left !== null && left <= HURRY ? 'ball-hurry' : ''}`}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle className="ball-track" cx="50" cy="50" r="45" />
        <circle className="ball-time" cx="50" cy="50" r="45" pathLength="1" strokeDasharray={`${share} 1`} />
      </svg>
      <strong>{number}</strong>
      {left !== null && (
        <span className="ball-left" role="timer" aria-label={t.play.timeLeft(Math.ceil(left))}>
          {Math.ceil(left)}
        </span>
      )}
    </div>
  );
}

/** Three lights that go out one by one before the first number, as at the start of a race. */
export function StartLights({ left }: { left: number }) {
  return (
    <div className="lights" aria-hidden="true">
      {[2, 1, 0].map((second) => (
        <i key={second} className={left > second ? 'light-on' : ''} />
      ))}
    </div>
  );
}
