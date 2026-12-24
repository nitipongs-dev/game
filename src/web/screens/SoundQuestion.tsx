import { useFeel } from '../feel.ts';
import { Sheet } from '../parts/Sheet.tsx';
import { SpeakerIcon } from '../parts/SoundButton.tsx';
import { useLanguage } from '../text/index.ts';

/** Comes once, before the first game. The phone may lie in a meeting, so nobody hears a car without asking for it. */
export function SoundQuestion({ onAnswered, onClose }: { onAnswered: () => void; onClose: () => void }) {
  const { t } = useLanguage();
  const { change } = useFeel();
  const answer = (sound: boolean) => {
    change({ sound });
    onAnswered();
  };
  return (
    <Sheet title={t.sound.title} onClose={onClose}>
      <div className="sheet-list sound-question">
        <p>{t.sound.why}</p>
        <button type="button" className="button button-main" onClick={() => answer(true)}>
          <SpeakerIcon on /> {t.sound.on}
        </button>
        <button type="button" className="button" onClick={() => answer(false)}>
          <SpeakerIcon on={false} /> {t.sound.off}
        </button>
        <p>{t.sound.check}</p>
      </div>
    </Sheet>
  );
}
