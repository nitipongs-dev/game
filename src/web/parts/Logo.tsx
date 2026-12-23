import { BRAND } from '../brand.ts';

/** The name of the game as a picture: two leaning words that pick up speed, and a shout. */
export function Logo() {
  const [first, second, shout] = BRAND.name.split(' ');
  return (
    <svg className="logo" viewBox="0 0 340 196" role="img" aria-label={BRAND.name}>
      <g className="logo-speed">
        <path d="M4 112h52M-6 134h48M8 156h36" />
      </g>
      <g transform="translate(34 70) rotate(-4) skewX(-9)">
        <text className="logo-first">{first}</text>
      </g>
      <g transform="translate(62 162) rotate(-4) skewX(-9)">
        <text className="logo-second">{second}</text>
      </g>
      <g transform="translate(284 62) rotate(8)">
        <path className="logo-bubble" d="M-42-27h84c7 0 12 5 12 12v26c0 7-5 12-12 12H2l-20 19 3-19h-27c-7 0-12-5-12-12v-26c0-7 5-12 12-12Z" />
        <text className="logo-shout" y="12">
          {shout}
        </text>
      </g>
    </svg>
  );
}
