import { TEXTS, useLanguage } from '../text/index.ts';
import type { Lang } from '../text/index.ts';

const NAMES: Record<Lang, string> = { th: 'ไทย', en: 'EN' };

export function LanguageSwitch() {
  const { lang, setLang } = useLanguage();
  return (
    <div className="switch" role="group" aria-label="ภาษา / Language">
      {(Object.keys(TEXTS) as Lang[]).map((choice) => (
        <button key={choice} type="button" lang={choice} aria-pressed={lang === choice} onClick={() => setLang(choice)}>
          {NAMES[choice]}
        </button>
      ))}
    </div>
  );
}
