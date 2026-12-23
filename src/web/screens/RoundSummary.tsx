import type { LocalRoom } from '../../room/adapters/local.ts';
import type { RoomView } from '../../room/core.ts';
import { useRoomClock } from '../hooks.ts';
import { ScoreTable } from '../parts/ScoreTable.tsx';
import { ScreenHead } from '../parts/ScreenHead.tsx';
import { useLanguage } from '../text/index.ts';

export function RoundSummary({ room, view }: { room: LocalRoom; view: RoomView }) {
  const { t } = useLanguage();
  const left = Math.max(0, Math.ceil((view.deadline - useRoomClock(room, true)) / 1000));
  return (
    <main className="screen summary">
      <ScreenHead title={t.scores.round(view.round + 1)} />
      <ScoreTable view={view} showClimb />
      <footer className="screen-foot">
        <p role="timer">{t.scores.auto(left)}</p>
        <button type="button" className="button button-main" onClick={() => room.send({ type: 'ready' })}>
          {t.scores.ready}
        </button>
      </footer>
    </main>
  );
}
