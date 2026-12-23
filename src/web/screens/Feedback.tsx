import { useState } from 'react';
import { Choice } from '../parts/Choice.tsx';
import { Sheet } from '../parts/Sheet.tsx';
import type { Understood, WantsMore } from '../playtest.ts';
import { useLanguage } from '../text/index.ts';

interface Props {
  /** The text to send, given the answers so far. */
  textOf: (wantsMore: WantsMore | null, understood: Understood | null) => string;
  onClose: () => void;
}

/** Two questions and the numbers of the game, for the player to pass on by hand. */
export function Feedback({ textOf, onClose }: Props) {
  const { t } = useLanguage();
  const [wantsMore, setWantsMore] = useState<WantsMore | null>(null);
  const [understood, setUnderstood] = useState<Understood | null>(null);
  const [copied, setCopied] = useState<boolean | null>(null);
  const text = textOf(wantsMore, understood);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  // Closing the phone's share panel counts as an error, and there is nothing to do about it.
  const share = () => void navigator.share({ text }).catch(() => {});

  return (
    <Sheet title={t.feedback.title} onClose={onClose}>
      <h3>{t.feedback.more}</h3>
      <Choice label={t.feedback.more} options={t.feedback.wantsMore} value={wantsMore} onChange={setWantsMore} />
      <h3>{t.feedback.when}</h3>
      <Choice label={t.feedback.when} options={t.feedback.understood} value={understood} onChange={setUnderstood} />
      <p className="feedback-note">{t.feedback.privacy}</p>
      <pre className="feedback-text">{text}</pre>
      <p className="feedback-note" role="status">
        {copied !== null && (copied ? t.feedback.copied : t.feedback.manual)}
      </p>
      <div className="sheet-foot">
        <button type="button" className="button button-main" onClick={copy}>
          {t.feedback.copy}
        </button>
        {'share' in navigator && (
          <button type="button" className="button" onClick={share}>
            {t.feedback.share}
          </button>
        )}
      </div>
    </Sheet>
  );
}
