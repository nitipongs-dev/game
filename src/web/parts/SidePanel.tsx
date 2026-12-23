import { CONFIG } from '../../engine/index.ts';
import type { RoomView } from '../../room/core.ts';
import { useLanguage } from '../text/index.ts';
import { BonusIcon } from './BonusIcon.tsx';
import { CardFace } from './CardFace.tsx';

/** What the player holds besides the three cards: the next card, the ±1, and the way to save them. */
export function SidePanel({ view, onPass }: { view: RoomView; onPass: () => void }) {
  const { t } = useLanguage();
  const { held, options, tokens, status } = view;
  const canPass = status === 'choosing' && options.length > 0 && options.every((option) => option.tokens === 1);
  return (
    <section className="side">
      <div className="side-next">
        <span>
          {t.play.nextCard}
          {!held && <small>{t.play.dealt}</small>}
        </span>
        {held ? <CardFace card={held} /> : <span className="side-unknown">?</span>}
      </div>
      <div className="side-tokens" role="img" aria-label={t.play.tokens(tokens)}>
        {Array.from({ length: CONFIG.maxTokens }, (_, index) => (
          <span key={index} className={index < tokens ? '' : 'side-no-token'}>
            <BonusIcon icon="shift" />
          </span>
        ))}
      </div>
      <div className="side-pass">
        {canPass && (
          <button type="button" className="button button-small" onClick={onPass}>
            {t.play.pass}
          </button>
        )}
      </div>
    </section>
  );
}
