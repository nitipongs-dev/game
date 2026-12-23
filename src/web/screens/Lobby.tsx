import { CONFIG } from '../../engine/index.ts';
import type { BotLevel } from '../../engine/index.ts';
import type { BotSeat } from '../../room/adapters/local.ts';
import { Choice } from '../parts/Choice.tsx';
import { Helmet } from '../parts/Helmet.tsx';
import { ScreenHead } from '../parts/ScreenHead.tsx';
import { useLanguage } from '../text/index.ts';

interface Props {
  bots: BotSeat[];
  onChange: (bots: BotSeat[]) => void;
  onStart: () => void;
  onBack: () => void;
}

/** Who plays: the person and one to seven bots, each with its own skill. */
export function Lobby({ bots, onChange, onStart, onBack }: Props) {
  const { t } = useLanguage();
  const setLevel = (persona: number, level: BotLevel) =>
    onChange(bots.map((bot) => (bot.persona === persona ? { ...bot, level } : bot)));
  const add = () => {
    const persona = t.bots.findIndex((_, index) => bots.every((bot) => bot.persona !== index));
    onChange([...bots, { kind: 'bot', level: bots.at(-1)!.level, persona }]);
  };

  return (
    <main className="screen lobby">
      <ScreenHead title={t.table.title} onBack={onBack} />
      <ul className="seats">
        <li>
          <Helmet player={{ colour: 0, bot: false }} />
          <b>{t.you}</b>
        </li>
        {bots.map(({ persona, level }) => {
          const name = t.bots[persona];
          return (
            <li key={persona}>
              <Helmet player={{ colour: persona + 1, bot: true }} />
              <b>{name}</b>
              <Choice
                label={t.table.level(name)}
                options={t.levels}
                value={level}
                onChange={(choice) => setLevel(persona, choice)}
              />
              <button
                type="button"
                className="seat-remove"
                aria-label={t.table.remove(name)}
                disabled={bots.length + 1 === CONFIG.minSeats}
                onClick={() => onChange(bots.filter((bot) => bot.persona !== persona))}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="m7 7 10 10M17 7 7 17" />
                </svg>
              </button>
            </li>
          );
        })}
        {bots.length + 1 < CONFIG.maxSeats && (
          <li className="seat-add">
            <button type="button" onClick={add}>
              + {t.table.add}
            </button>
          </li>
        )}
      </ul>
      <footer className="screen-foot">
        <p>{t.table.length}</p>
        <button type="button" className="button button-main" onClick={onStart}>
          {t.table.start}
        </button>
      </footer>
    </main>
  );
}
