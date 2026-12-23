import type { LineIcon } from '../../engine/index.ts';

const SHAPES: Record<LineIcon | 'closed', React.ReactNode> = {
  wild: (
    <>
      <circle className="icon-fill" cx="12" cy="12" r="11" />
      <path className="icon-stroke" d="M12 6v12M6.8 9l10.4 6M17.2 9 6.8 15" strokeWidth="3.2" />
    </>
  ),
  shift: (
    <>
      <rect className="icon-fill" x="1" y="1" width="22" height="22" rx="5" />
      <path className="icon-stroke" d="M4 9h7M7.5 5.5v7M4 17h7M15 8.5 18 6.5V18" strokeWidth="2.6" />
    </>
  ),
  gem: (
    <>
      <path className="icon-fill" d="M6.5 2.5h11L23 10 12 22.5 1 10z" />
      <path className="icon-stroke" d="M1.5 10h21M6.5 3l5.5 19 5.5-19" strokeWidth="1.4" />
    </>
  ),
  none: <circle className="icon-fill" cx="12" cy="12" r="3" />,
  closed: <path className="icon-stroke" d="m6 12.5 4.2 4.3L18.5 8" strokeWidth="3.6" />,
};

/** The bonus of a line. Every kind has its own shape and colour, so nobody has to rely on the colour. */
export function BonusIcon({ icon }: { icon: LineIcon | 'closed' }) {
  return (
    <svg className={`icon icon-${icon}`} viewBox="0 0 24 24" aria-hidden="true">
      {SHAPES[icon]}
    </svg>
  );
}
