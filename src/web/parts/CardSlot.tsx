import { useEffect, useState } from 'react';
import { CELLS } from '../../engine/index.ts';
import type { Card } from '../../engine/index.ts';
import { useLanguage } from '../text/index.ts';
import type { Shout } from '../turn.ts';
import { CardFace } from './CardFace.tsx';
import type { Way } from './CardFace.tsx';
import { ShoutPop } from './ShoutPop.tsx';

/** How long a full card stays to be admired before the new one takes its place. */
const FAREWELL = 900;

interface Props {
  card: Card;
  label: string;
  ways: ReadonlyMap<number, Way>;
  onMark: (cell: number) => void;
  shout?: Shout;
  /** Changes with every shout. */
  beat: number;
}

/** One of the three places on the table. It shows what a mark achieved and swaps full cards for new ones. */
export function CardSlot({ card, label, ways, onMark, shout, beat }: Props) {
  const { t } = useLanguage();
  const [current, setCurrent] = useState(card);
  const [leaving, setLeaving] = useState<Card | null>(null);
  if (card.id !== current.id) {
    setLeaving({ ...current, marked: 2 ** CELLS - 1 });
    setCurrent(card);
  }

  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(() => setLeaving(null), FAREWELL);
    return () => clearTimeout(timer);
  }, [leaving]);

  return (
    <section className="slot" aria-label={label}>
      <div key={card.id} className="slot-card">
        <CardFace card={card} ways={ways} onMark={onMark} fresh={leaving ? [] : shout?.lines} />
      </div>
      {leaving && (
        <div className="slot-leaving" aria-hidden="true">
          <CardFace card={leaving} />
        </div>
      )}
      {shout && <ShoutPop key={beat} shout={shout} />}
      <span className="unseen" role="status">
        {shout && `${shout.word} +${shout.points} ${t.play.points}`}
      </span>
    </section>
  );
}
