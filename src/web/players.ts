import type { RoomView } from '../room/core.ts';
import type { Text } from './text/index.ts';

/** How a seat looks on the screen. */
export interface Player {
  seat: number;
  name: string;
  you: boolean;
  bot: boolean;
  /** Picks the colour of the helmet. */
  colour: number;
}

export function playersOf({ seats, seat: me }: Pick<RoomView, 'seats' | 'seat'>, t: Text): Player[] {
  return seats.map((occupant, seat) => {
    const bot = occupant.kind === 'bot';
    return {
      seat,
      name: bot ? t.bots[occupant.persona] : t.you,
      you: seat === me,
      bot,
      colour: bot ? occupant.persona + 1 : 0,
    };
  });
}
