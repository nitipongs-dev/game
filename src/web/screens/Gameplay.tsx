import { useEffect, useEffectEvent } from 'react';
import { CONFIG, TIMERS } from '../../engine/index.ts';
import type { LocalRoom } from '../../room/adapters/local.ts';
import type { RoomView } from '../../room/core.ts';
import { HURRY } from '../cues.ts';
import { useFeel } from '../feel.ts';
import { useRoomClock } from '../hooks.ts';
import { BagStrip } from '../parts/BagStrip.tsx';
import type { Way } from '../parts/CardFace.tsx';
import { CardSlot } from '../parts/CardSlot.tsx';
import { NumberBall, StartLights } from '../parts/NumberBall.tsx';
import { RivalStrip } from '../parts/RivalStrip.tsx';
import { SidePanel } from '../parts/SidePanel.tsx';
import { SpeedLines } from '../parts/SpeedLines.tsx';
import { formatPoints, useLanguage } from '../text/index.ts';
import type { Text } from '../text/index.ts';
import type { Turn } from '../turn.ts';

/** The one sentence that says what to do now, or what just happened. */
function hintFor({ stage, status, options, current, pendingWilds }: RoomView, turn: Turn, t: Text): string {
  if (stage === 'countdown') return t.hint.countdown;
  if (status === 'wild') return t.hint.wild(pendingWilds);
  if (status === 'choosing') {
    return options.some(({ tokens }) => tokens === 0) ? t.hint.exact(current!) : t.hint.shift(current!);
  }
  const gained = turn.points > 0 ? t.hint.gained(formatPoints(turn.points)) : null;
  if (turn.note === 'timeUp') return gained ? `${t.hint.timeUp} ${gained}` : t.hint.timeUp;
  return turn.note ? t.hint[turn.note] : (gained ?? t.hint.marked);
}

interface Props {
  room: LocalRoom;
  view: RoomView;
  turn: Turn;
  onMenu: () => void;
  onScores: () => void;
}

export function Gameplay({ room, view, turn, onMenu, onScores }: Props) {
  const { t } = useLanguage();
  const { stage, status, draw, cards, options, current } = view;
  const left = Math.max(0, (view.deadline - useRoomClock(room, true)) / 1000);
  const moving = stage === 'mark' && status !== 'done';
  const mine = view.standings.find(({ seat }) => seat === view.seat)!;
  const combo = Math.max(0, ...turn.shouts.map((shout) => shout.combo));

  const { speaker } = useFeel();
  const rev = useEffectEvent(() => speaker.play({ name: 'hurry', left }));
  const hurry = moving && left <= HURRY;
  useEffect(() => (hurry ? rev() : undefined), [hurry]);

  const waysOf = (slot: number): Map<number, Way> =>
    new Map(
      options
        .filter((option) => option.slot === slot)
        .map(({ cell, tokens }) => [cell, status === 'wild' ? 'wild' : tokens ? 'shift' : 'exact']),
    );

  return (
    <main className="screen play">
      <header className="play-head">
        <button type="button" className="round-button" aria-label={t.play.menu} onClick={onMenu}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M8.5 6v12M15.5 6v12" />
          </svg>
        </button>
        <p className="play-lap">
          <b>{t.play.round(view.round + 1, CONFIG.rounds)}</b>
          {view.drawInRound > 0 && <span>{t.play.draw(view.drawInRound, CONFIG.drawsPerRound)}</span>}
        </p>
        {current === null ? (
          <StartLights left={left} />
        ) : (
          <NumberBall
            key={draw}
            number={current}
            left={moving ? (status === 'wild' ? left : Math.min(left, TIMERS.mark)) : null}
            full={TIMERS.mark}
          />
        )}
        <p className="play-score">
          <b>{formatPoints(mine.total)}</b>
          <span>{t.play.rank(mine.rank)}</span>
        </p>
      </header>
      <RivalStrip view={view} onOpen={onScores} />
      <BagStrip ballsLeft={view.ballsLeft} current={current} />
      <p className={`hint ${moving ? 'hint-now' : ''} hint-${status}`} aria-live="polite">
        {hintFor(view, turn, t)}
      </p>
      <div className="board">
        <div className="board-grid">
          {cards.map((card, slot) => (
            <CardSlot
              key={slot}
              card={card}
              label={t.play.card(slot + 1)}
              ways={waysOf(slot)}
              onMark={(cell) => room.send({ type: 'mark', draw, slot, cell })}
              shout={turn.shouts.findLast((shout) => shout.slot === slot)}
              beat={turn.beat}
            />
          ))}
          <SidePanel view={view} onPass={() => room.send({ type: 'pass', draw })} />
        </div>
        {combo > 1 && <SpeedLines key={turn.beat} combo={combo} />}
      </div>
    </main>
  );
}
