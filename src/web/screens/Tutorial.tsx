import { useState } from 'react';
import { boardFor } from '../../engine/index.ts';
import { moveCue } from '../cues.ts';
import { useFeel } from '../feel.ts';
import { useShake } from '../hooks.ts';
import { startLesson, STEPS, tapCell, toStep } from '../lesson.ts';
import { CardFace } from '../parts/CardFace.tsx';
import type { Way } from '../parts/CardFace.tsx';
import { NumberBall } from '../parts/NumberBall.tsx';
import { ScreenHead } from '../parts/ScreenHead.tsx';
import { ShoutPop } from '../parts/ShoutPop.tsx';
import { SpeedLines } from '../parts/SpeedLines.tsx';
import { useLanguage } from '../text/index.ts';
import { NEW_TURN, nextTurn } from '../turn.ts';

/** Four taps on real cards, one idea at a time, and a last page with the shape of a game. */
export function Tutorial({ onDone }: { onDone: (skipped: boolean) => void }) {
  const { t } = useLanguage();
  const { give } = useFeel();
  const [index, setIndex] = useState(0);
  const [lesson, setLesson] = useState(startLesson);
  const [turn, setTurn] = useState(NEW_TURN);
  const { options, status, current } = boardFor(lesson.state, 0);
  const step = STEPS.at(index);
  const [shout] = turn.shouts;
  const box = useShake<HTMLDivElement>(shout, turn.beat);

  const tap = (cell: number) => {
    const result = tapCell(lesson, cell);
    if (!result) return;
    setLesson(result.lesson);
    setTurn(nextTurn(turn, result.events, 0, 0));
    give(moveCue(result.events, 0));
  };

  const next = () => {
    const following = STEPS.at(index + 1);
    if (following) setLesson(toStep(lesson, following));
    setTurn({ ...NEW_TURN, beat: turn.beat });
    setIndex(index + 1);
  };

  const head = (
    <ScreenHead title={t.tutorial.title}>
      <ol className="tutorial-steps" aria-label={`${index + 1}/${STEPS.length + 1}`}>
        {[...STEPS, 'ready'].map((name, position) => (
          <li key={name} className={position <= index ? 'step-on' : ''} />
        ))}
      </ol>
      <button type="button" className="text-button" onClick={() => onDone(true)}>
        {t.tutorial.skip}
      </button>
    </ScreenHead>
  );

  if (!step) {
    const { title, points, done } = t.tutorial.steps.ready;
    return (
      <main className="screen tutorial">
        {head}
        <div className="tutorial-ready">
          <h2>{title}</h2>
          <ul>
            {points.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        </div>
        <footer className="screen-foot">
          <button type="button" className="button button-main" onClick={() => onDone(false)}>
            {done}
          </button>
        </footer>
      </main>
    );
  }

  const words = t.tutorial.steps[step];
  const done = status === 'done';
  const ways = new Map<number, Way>(
    options.map(({ cell, tokens }) => [cell, status === 'wild' ? 'wild' : tokens ? 'shift' : 'exact']),
  );

  return (
    <main className="screen tutorial">
      {head}
      <div className="tutorial-table">
        <NumberBall key={step} number={current!} left={null} full={1} />
        <div ref={box} className="tutorial-card" key={lesson.card.id}>
          <CardFace card={lesson.card} ways={ways} onMark={tap} fresh={shout?.lines} />
          {shout && <ShoutPop key={turn.beat} shout={shout} />}
        </div>
        {shout && shout.combo > 1 && <SpeedLines key={turn.beat} combo={shout.combo} />}
      </div>
      <div className="tutorial-words" aria-live="polite">
        <h2>{words.title}</h2>
        <p>{done ? words.done : status === 'wild' ? t.tutorial.steps.combo.wild : words.text}</p>
      </div>
      <footer className="screen-foot">
        <button type="button" className="button button-main" disabled={!done} onClick={next}>
          {t.next}
        </button>
      </footer>
    </main>
  );
}
