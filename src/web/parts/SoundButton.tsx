import { canBeSilenced, useFeel } from '../feel.ts';
import { useLanguage } from '../text/index.ts';

function SpeakerIcon({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path className="icon-solid" d="M4 9.5h3.5L12 6v12l-4.5-3.5H4Z" />
      <path d={on ? 'M15.5 9.5a4 4 0 0 1 0 5M18 7a8 8 0 0 1 0 10' : 'm16 9.5 5 5m0-5-5 5'} />
    </svg>
  );
}

function PhoneIcon({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M9 5.5h6v13H9Z" />
      <path d={on ? 'M5.5 9v6M18.5 9v6M2.5 10.5v3M21.5 10.5v3' : 'm4 20 16-16'} />
    </svg>
  );
}

/** Turns the sound off and on again with one tap, from any screen. */
export function SoundButton() {
  const { t } = useLanguage();
  const { sound, change } = useFeel();
  return (
    <button
      type="button"
      className="round-button sound-button"
      aria-label={sound ? t.feel.mute : t.feel.unmute}
      onClick={() => change({ sound: !sound })}
    >
      <SpeakerIcon on={sound} />
    </button>
  );
}

/** Both switches with their names, for the menu. */
export function FeelSwitches() {
  const { t } = useLanguage();
  const { sound, vibration, change } = useFeel();
  const switches = [
    { name: t.feel.sound, on: sound, icon: <SpeakerIcon on={sound} />, flip: () => change({ sound: !sound }) },
    { name: t.feel.vibration, on: vibration, icon: <PhoneIcon on={vibration} />, flip: () => change({ vibration: !vibration }) },
  ];
  return (
    <div className="feel-switches">
      {switches.map(({ name, on, icon, flip }) => (
        <button key={name} type="button" role="switch" aria-checked={on} aria-label={name} onClick={flip}>
          {icon}
          <span>
            {name} <b>{on ? t.feel.on : t.feel.off}</b>
          </span>
        </button>
      ))}
      {sound && canBeSilenced() && <p>{t.feel.silenced}</p>}
    </div>
  );
}
