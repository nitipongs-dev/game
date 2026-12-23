import { useState } from 'react';
import type { LocalRoom } from '../../room/adapters/local.ts';
import type { RoomView } from '../../room/core.ts';
import { useRoomClock } from '../hooks.ts';
import { CardFace } from '../parts/CardFace.tsx';
import { ScreenHead } from '../parts/ScreenHead.tsx';
import { useLanguage } from '../text/index.ts';

const KIND_NAMES = { chain: 'Chain', treasure: 'Treasure' };

export function CardSelection({ room, view }: { room: LocalRoom; view: RoomView }) {
  const { t } = useLanguage();
  const [choice, setChoice] = useState<number | null>(null);
  const left = Math.max(0, Math.ceil((view.deadline - useRoomClock(room, true)) / 1000));
  return (
    <main className="screen pick">
      <ScreenHead title={t.pick.title}>
        <span className="time" role="timer" aria-label={t.play.timeLeft(left)}>
          {left}
        </span>
      </ScreenHead>
      <p className="pick-why">{t.pick.why}</p>
      <div className="pick-cards">
        {view.hand.map((card, index) => (
          <button
            key={card.id}
            type="button"
            className="pick-card"
            aria-pressed={choice === index}
            onClick={() => setChoice(index)}
          >
            <CardFace card={card} />
            <span>
              <b>{KIND_NAMES[card.kind]}</b> <small>{t.pick[card.kind]}</small>
            </span>
          </button>
        ))}
      </div>
      <footer className="screen-foot">
        <button
          type="button"
          className="button button-main"
          disabled={choice === null}
          onClick={() => room.send({ type: 'hold', index: choice! })}
        >
          {choice === null ? t.pick.choose : t.pick.confirm}
        </button>
      </footer>
    </main>
  );
}
