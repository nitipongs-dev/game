import type { Player } from '../players.ts';

/** A player's face: a racing helmet in the player's colour. Bots have an antenna. */
export function Helmet({ player }: { player: Pick<Player, 'colour' | 'bot'> }) {
  return (
    <svg className={`helmet colour-${player.colour}`} viewBox="0 0 48 48" aria-hidden="true">
      {player.bot && (
        <>
          <path className="helmet-line" d="M22 11 17 3.5" />
          <circle className="helmet-shell" cx="16.5" cy="4" r="3" />
        </>
      )}
      <path
        className="helmet-shell"
        d="M4 29C4 17.5 12.5 10 24 10s20 7.5 20 18.5V36c0 4.5-2.5 7-7 7H14C7.5 43 4 37.5 4 29Z"
      />
      <path className="helmet-stripe" d="M20 11.5c3-.6 6.5-.6 9.5.2l1.5 7.8h-9z" />
      <path className="helmet-visor" d="M21 20.5h22.3c.5 2 .7 4 .7 6.5v5.5H26c-5 0-8-2.5-8-6.3 0-3.2 1-5.7 3-5.7Z" />
      <circle className="helmet-eye" cx="28" cy="26.5" r="2.3" />
      <circle className="helmet-eye" cx="37" cy="26.5" r="2.3" />
    </svg>
  );
}
