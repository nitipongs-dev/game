import { Helmet } from '../parts/Helmet.tsx';
import { LanguageSwitch } from '../parts/LanguageSwitch.tsx';
import { Logo } from '../parts/Logo.tsx';
import { SoundButton } from '../parts/SoundButton.tsx';
import { useLanguage } from '../text/index.ts';

const LINE_UP = [3, 1, 0, 2, 4];

export function Home({ onPlay, onHelp }: { onPlay: () => void; onHelp: () => void }) {
  const { t } = useLanguage();
  return (
    <main className="screen home">
      <div className="home-top">
        <small>{t.home.version(__VERSION__)}</small>
        <LanguageSwitch />
        <SoundButton />
      </div>
      <div className="home-title">
        <h1>
          <Logo />
        </h1>
        <p>
          {t.home.tagline.map((line) => (
            <span key={line}>{line}</span>
          ))}
        </p>
      </div>
      <div className="home-line-up" aria-hidden="true">
        {LINE_UP.map((colour) => (
          <Helmet key={colour} player={{ colour, bot: colour !== 0 }} />
        ))}
      </div>
      <nav className="home-menu">
        <button type="button" className="button button-main" onClick={onPlay}>
          {t.home.play}
        </button>
        <button type="button" className="button" disabled>
          {t.home.friends} <small>{t.home.soon}</small>
        </button>
        <button type="button" className="button" onClick={onHelp}>
          {t.home.howTo}
        </button>
      </nav>
      <p className="home-free">{t.home.free}</p>
    </main>
  );
}
