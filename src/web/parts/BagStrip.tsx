import { CONFIG } from '../../engine/index.ts';
import { useLanguage } from '../text/index.ts';

const BALLS = Array.from({ length: CONFIG.ballsPerNumber }, (_, ball) => ball);

/** Which numbers can still come out in this round. */
export function BagStrip({ ballsLeft, current }: { ballsLeft: readonly number[]; current: number | null }) {
  const { t } = useLanguage();
  return (
    <div className="bag">
      <span>{t.play.bag}</span>
      <ol>
        {ballsLeft.slice(1).map((left, index) => {
          const number = index + 1;
          return (
            <li
              key={number}
              className={`${left === 0 ? 'bag-empty' : ''} ${number === current ? 'bag-now' : ''}`}
              aria-label={t.play.bagItem(number, left)}
            >
              <b>{number}</b>
              {BALLS.map((ball) => (
                <i key={ball} className={ball < left ? 'bag-ball' : ''} />
              ))}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
