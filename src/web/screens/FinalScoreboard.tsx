import type { Awards } from '../../engine/index.ts';
import type { RoomView } from '../../room/core.ts';
import { Helmet } from '../parts/Helmet.tsx';
import { ScoreTable } from '../parts/ScoreTable.tsx';
import { playersOf } from '../players.ts';
import { useLanguage } from '../text/index.ts';

interface Props {
  view: RoomView;
  onRematch: () => void;
  onHome: () => void;
  onFeedback: () => void;
}

export function FinalScoreboard({ view, onRematch, onHome, onFeedback }: Props) {
  const { t } = useLanguage();
  const players = playersOf(view, t);
  const awards = view.awards!;
  const row = (seat: number) => view.standings.find((standing) => standing.seat === seat)!;
  const namesOf = (seats: readonly number[]) => seats.map((seat) => players[seat].name).join(t.and);
  const [champion] = awards.champion;

  const prizes: { key: Exclude<keyof Awards, 'champion'>; title: string; why: (seat: number) => string }[] = [
    { key: 'comboMaster', title: 'Combo Master', why: (seat) => t.final.comboMaster(row(seat).bestCombo) },
    { key: 'bingoMaster', title: 'Bingo Master', why: (seat) => t.final.bingoMaster(row(seat).lines) },
    {
      key: 'comebackKing',
      title: 'Comeback King',
      why: (seat) => t.final.comebackKing(view.roundRanks[0][seat] - view.roundRanks.at(-1)![seat]),
    },
  ];

  return (
    <main className="screen final">
      <header className="final-head">
        <Helmet player={players[champion]} />
        <div>
          <small>Champion</small>
          <h1>
            {awards.champion.length === 1 && players[champion].you
              ? t.final.youWin
              : t.final.wins(namesOf(awards.champion), awards.champion.length > 1)}
          </h1>
        </div>
      </header>
      <ScoreTable view={view} />
      <ul className="prizes">
        {prizes.map(({ key, title, why }) => {
          const seats = awards[key];
          return (
            <li key={key} className={seats.length > 0 ? '' : 'prize-none'}>
              <b>{title}</b>
              {seats.length > 0 ? (
                <>
                  <span className="prize-names">{namesOf(seats)}</span>
                  <small>{why(seats[0])}</small>
                </>
              ) : (
                <small>{t.final.nobody}</small>
              )}
            </li>
          );
        })}
      </ul>
      <footer className="screen-foot">
        <button type="button" className="button button-main" onClick={onRematch}>
          {t.final.rematch}
        </button>
        <div className="final-more">
          <button type="button" className="button" onClick={onFeedback}>
            {t.final.feedback}
          </button>
          <button type="button" className="button" onClick={onHome}>
            {t.final.home}
          </button>
        </div>
      </footer>
    </main>
  );
}
