import { useLanguage } from '../text/index.ts';
import { SoundButton } from './SoundButton.tsx';

interface Props {
  title: string;
  onBack?: () => void;
  /** What sits at the right end, such as the time that is left. */
  children?: React.ReactNode;
}

export function ScreenHead({ title, onBack, children }: Props) {
  const { t } = useLanguage();
  return (
    <header className="screen-head">
      {onBack && (
        <button type="button" className="round-button" aria-label={t.back} onClick={onBack}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M14.5 5.5 8 12l6.5 6.5" />
          </svg>
        </button>
      )}
      <h1>{title}</h1>
      {children}
      <SoundButton />
    </header>
  );
}
