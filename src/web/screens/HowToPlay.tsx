import type { LineIcon } from '../../engine/index.ts';
import { BonusIcon } from '../parts/BonusIcon.tsx';
import { Sheet } from '../parts/Sheet.tsx';
import { useLanguage } from '../text/index.ts';

const BONUSES = ['wild', 'shift', 'gem'] as const satisfies LineIcon[];
const NAMES = { wild: 'Wild', shift: '±1', gem: 'Gem' };

export function HowToPlay({ onClose, onTutorial }: { onClose: () => void; onTutorial?: () => void }) {
  const { t } = useLanguage();
  return (
    <Sheet title={t.help.title} onClose={onClose}>
      <dl className="help">
        {t.help.basics.map(([word, meaning]) => (
          <div key={word}>
            <dt>{word}</dt>
            <dd>{meaning}</dd>
          </div>
        ))}
        {BONUSES.map((icon) => (
          <div key={icon}>
            <dt>
              <BonusIcon icon={icon} /> {NAMES[icon]}
            </dt>
            <dd>{t.help[icon]}</dd>
          </div>
        ))}
      </dl>
      <ul className="help-more">
        {t.help.more.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      {onTutorial && (
        <div className="sheet-foot">
          <button type="button" className="button button-main" onClick={onTutorial}>
            {t.help.tutorial}
          </button>
        </div>
      )}
    </Sheet>
  );
}
