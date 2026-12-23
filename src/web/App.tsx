import { useEffect, useState } from 'react';
import { LocalRoom } from '../room/adapters/local.ts';
import { FeelContext } from './feel.ts';
import type { Feel } from './feel.ts';
import { useBackButton } from './hooks.ts';
import { Visit } from './playtest.ts';
import { useSaved } from './saved.ts';
import { Game } from './screens/Game.tsx';
import { Home } from './screens/Home.tsx';
import { HowToPlay } from './screens/HowToPlay.tsx';
import { Lobby } from './screens/Lobby.tsx';
import { Tutorial } from './screens/Tutorial.tsx';
import { Speaker } from './sound/speaker.ts';
import { LanguageContext, TEXTS } from './text/index.ts';

type Screen = { name: 'home' | 'help' | 'tutorial' | 'lobby' } | { name: 'game'; room: LocalRoom };

const visit = new Visit();
const speaker = new Speaker();

export function App() {
  const [saved, save] = useSaved();
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  const { lang } = saved;
  const t = TEXTS[lang];

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => speaker.attach(), []);
  useEffect(() => speaker.turn(saved.sound), [saved.sound]);

  const feel: Feel = {
    sound: saved.sound,
    vibration: saved.vibration,
    change: (update) => {
      save(update);
      // The switch answers in the language it switches on.
      if (update.vibration) navigator.vibrate?.(80);
    },
    give: (cue) => {
      if (!cue) return;
      speaker.play(cue.sound);
      if (saved.vibration && cue.buzz.length > 0) navigator.vibrate?.(cue.buzz);
    },
    speaker,
  };

  const goHome = () => setScreen({ name: 'home' });
  // The game looks after the back button itself, because there it must not leave at once.
  useBackButton(screen.name !== 'home' && screen.name !== 'game', goHome);

  const openTutorial = () => {
    visit.startTutorial();
    setScreen({ name: 'tutorial' });
  };

  return (
    <LanguageContext value={{ lang, t, setLang: (choice) => save({ lang: choice }) }}>
      <FeelContext value={feel}>
        {(screen.name === 'home' || screen.name === 'help') && (
          <Home
            onPlay={() => (saved.learned ? setScreen({ name: 'lobby' }) : openTutorial())}
            onHelp={() => setScreen({ name: 'help' })}
          />
        )}
        {screen.name === 'help' && <HowToPlay onClose={goHome} onTutorial={openTutorial} />}
        {screen.name === 'tutorial' && (
          <Tutorial
            onDone={(skipped) => {
              visit.endTutorial(skipped);
              save({ learned: true });
              setScreen({ name: 'lobby' });
            }}
          />
        )}
        {screen.name === 'lobby' && (
          <Lobby
            bots={saved.bots}
            onChange={(bots) => save({ bots })}
            onStart={() => setScreen({ name: 'game', room: new LocalRoom(saved.bots) })}
            onBack={goHome}
          />
        )}
        {screen.name === 'game' && (
          <Game
            room={screen.room}
            visit={visit}
            games={saved.games}
            onFinish={() => save({ games: saved.games + 1 })}
            onLeave={() => {
              screen.room.close();
              goHome();
            }}
          />
        )}
        <p className="rotate">{t.rotate}</p>
      </FeelContext>
    </LanguageContext>
  );
}
