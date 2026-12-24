import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from 'react';
import type { LocalRoom } from '../../room/adapters/local.ts';
import type { RoomView } from '../../room/core.ts';
import { roomCue } from '../cues.ts';
import { useFeel } from '../feel.ts';
import { useBackButton, useWakeLock } from '../hooks.ts';
import { ScoreTable } from '../parts/ScoreTable.tsx';
import { Sheet } from '../parts/Sheet.tsx';
import { newStats, reportText, track } from '../playtest.ts';
import type { Visit } from '../playtest.ts';
import { useLanguage } from '../text/index.ts';
import { NEW_TURN, nextTurn } from '../turn.ts';
import { CardSelection } from './CardSelection.tsx';
import { Feedback } from './Feedback.tsx';
import { FinalScoreboard } from './FinalScoreboard.tsx';
import { Gameplay } from './Gameplay.tsx';
import { HowToPlay } from './HowToPlay.tsx';
import { PauseMenu } from './PauseMenu.tsx';
import { RoundSummary } from './RoundSummary.tsx';

interface Props {
  room: LocalRoom;
  visit: Visit;
  /** Games finished on this phone. */
  games: number;
  onFinish: () => void;
  onLeave: () => void;
}

type OpenSheet = 'menu' | 'help' | 'scores' | 'feedback';

/** Follows one room through every stage. Whatever is open on top of the table pauses the game. */
export function Game({ room, visit, games, onFinish, onLeave }: Props) {
  const { t } = useLanguage();
  const { sound, vibration, give, speaker } = useFeel();
  const { view } = useSyncExternalStore(room.subscribe, room.getSnapshot);
  const [turn, setTurn] = useState(NEW_TURN);
  const [sheet, setSheet] = useState<OpenSheet | null>(null);
  const [startedAt] = useState(() => room.now());
  const stats = useRef(newStats(startedAt));

  const follow = useEffectEvent((before: RoomView) => {
    const { view, events } = room.getSnapshot();
    setTurn((turn) => nextTurn(turn, events, view.seat, before.tokens));
    give(roomCue(view, events, before.stage));
    if (view.stage === 'finished' && stats.current.end === null) onFinish();
    track(stats.current, view, events, room.now());
    if (events.some((event) => event.type === 'mark' && event.seat === view.seat)) visit.marked();
    return view;
  });
  useEffect(() => {
    let { view } = room.getSnapshot();
    return room.subscribe(() => {
      view = follow(view);
    });
  }, [room]);

  // At the end nothing is left to miss, so the winner's tune plays on.
  const paused = sheet !== null && view.stage !== 'finished';
  useEffect(() => {
    if (paused) room.pause();
    else room.resume();
    speaker.hold(paused);
  }, [room, speaker, paused]);
  useEffect(
    () => () => {
      speaker.hush();
      speaker.hold(false);
    },
    [speaker],
  );

  useEffect(() => {
    const onHide = () => {
      if (!document.hidden || room.getSnapshot().view.stage === 'finished') return;
      room.pause();
      setSheet((open) => open ?? 'menu');
    };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, [room]);

  useWakeLock();
  useBackButton(true, () => {
    if (sheet) setSheet(null);
    else if (view.stage === 'finished') onLeave();
    else setSheet('menu');
  });

  const rematch = () => {
    stats.current = newStats(room.now());
    speaker.hush();
    room.send({ type: 'rematch' });
  };

  const close = () => setSheet(null);

  return (
    <>
      {view.stage === 'pick' ? (
        <CardSelection key={view.commitment} room={room} view={view} />
      ) : view.stage === 'break' ? (
        <RoundSummary room={room} view={view} />
      ) : view.stage === 'finished' ? (
        <FinalScoreboard view={view} onRematch={rematch} onHome={onLeave} onFeedback={() => setSheet('feedback')} />
      ) : (
        <Gameplay
          room={room}
          view={view}
          turn={turn}
          onMenu={() => setSheet('menu')}
          onScores={() => setSheet('scores')}
        />
      )}

      {sheet === 'menu' && <PauseMenu onResume={close} onHelp={() => setSheet('help')} onLeave={onLeave} />}
      {sheet === 'help' && <HowToPlay onClose={() => setSheet('menu')} />}
      {sheet === 'scores' && (
        <Sheet title={t.scores.title} onClose={close}>
          <ScoreTable view={view} />
          <p className="feedback-note">{t.scores.tap}</p>
        </Sheet>
      )}
      {sheet === 'feedback' && (
        <Feedback
          onClose={close}
          textOf={(wantsMore, understood) =>
            reportText(
              {
                view,
                stats: stats.current,
                visit,
                game: games,
                wantsMore,
                understood,
                screen: { width: innerWidth, height: innerHeight },
                userAgent: navigator.userAgent,
                sound,
                played: speaker.played,
                vibration,
              },
              t,
            )
          }
        />
      )}
    </>
  );
}
