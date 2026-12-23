import { useState } from 'react';
import { LanguageSwitch } from '../parts/LanguageSwitch.tsx';
import { Sheet } from '../parts/Sheet.tsx';
import { FeelSwitches } from '../parts/SoundButton.tsx';
import { useLanguage } from '../text/index.ts';

interface Props {
  onResume: () => void;
  onHelp: () => void;
  onLeave: () => void;
}

export function PauseMenu({ onResume, onHelp, onLeave }: Props) {
  const { t } = useLanguage();
  const [sure, setSure] = useState(false);
  return (
    <Sheet title={t.menu.title} onClose={onResume}>
      <div className="sheet-list">
        <button type="button" className="button button-main" onClick={onResume}>
          {t.menu.resume}
        </button>
        <button type="button" className="button" onClick={onHelp}>
          {t.home.howTo}
        </button>
        <button type="button" className="button" onClick={() => (sure ? onLeave() : setSure(true))}>
          {sure ? t.menu.sure : t.menu.leave}
        </button>
        <FeelSwitches />
        <LanguageSwitch />
      </div>
    </Sheet>
  );
}
