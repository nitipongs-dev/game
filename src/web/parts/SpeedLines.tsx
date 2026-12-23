import type { CSSProperties } from 'react';

/** Lines that shoot past when a combo grows. The longer the combo, the more of them. */
export function SpeedLines({ combo }: { combo: number }) {
  return (
    <div className="speed" aria-hidden="true">
      {Array.from({ length: 6 + 3 * Math.min(combo, 6) }, (_, line) => (
        // Steps of the golden ratio spread any number of lines without a pattern.
        <i
          key={line}
          style={{ top: `${((line * 0.618) % 1) * 100}%`, '--late': `${((line * 0.414) % 1) * 0.35}s` } as CSSProperties}
        />
      ))}
    </div>
  );
}
