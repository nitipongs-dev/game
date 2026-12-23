import { CELLS, CENTRE, isLineClosed, isMarked, LINES, LINES_THROUGH, withMark } from '../../engine/index.ts';
import type { Card } from '../../engine/index.ts';
import { canTick, useFeel } from '../feel.ts';
import { useLanguage } from '../text/index.ts';
import { BonusIcon } from './BonusIcon.tsx';
import { Tick } from './Tick.tsx';

/** Why a cell can be marked right now. */
export type Way = 'exact' | 'shift' | 'wild';

interface Props {
  card: Card;
  /** Cells that can be marked, by cell. */
  ways?: ReadonlyMap<number, Way>;
  /** Cells become buttons when this is given. */
  onMark?: (cell: number) => void;
  /** Lines that were closed a moment ago. */
  fresh?: readonly number[];
}

/** Row icons sit to the right of the card's cells, column icons below them. */
const iconPlace = (line: number) =>
  line < 3 ? { gridRow: line + 1, gridColumn: 4 } : { gridRow: 4, gridColumn: line - 2 };

export function CardFace({ card, ways, onMark, fresh = [] }: Props) {
  const { t } = useLanguage();
  const { vibration } = useFeel();
  const ticks = vibration && canTick();

  /** Also true once the line is closed, so that a tick stays in place while the phone still handles its tap. */
  const closesLine = (index: number) =>
    LINES_THROUGH[index].some((line) => isLineClosed(withMark(card.marked, index), line));

  const cell = (index: number) => {
    const marked = isMarked(card.marked, index);
    const way = ways?.get(index);
    const flash = fresh.some((line) => LINES_THROUGH[index].includes(line));
    const props = {
      className: `cell ${marked ? 'cell-marked' : way ? `cell-${way}` : ''} ${flash ? 'cell-flash' : ''}`,
      style: { gridRow: Math.floor(index / 3) + 1, gridColumn: (index % 3) + 1 },
    };
    const face = index === CENTRE ? <span className="cell-free">FREE</span> : <span>{card.numbers[index]}</span>;
    if (!onMark) return <span key={index} {...props}>{face}</span>;
    const state = marked ? t.play.marked : way === 'shift' ? t.play.canShift : way ? t.play.canMark : '';
    return (
      <button
        key={index}
        {...props}
        type="button"
        disabled={!way}
        aria-label={`${index === CENTRE ? 'FREE' : card.numbers[index]} ${state}`}
        onClick={() => onMark(index)}
      >
        {face}
        {ticks && closesLine(index) && <Tick />}
      </button>
    );
  };

  return (
    <div className={`card card-${card.kind}`}>
      {Array.from({ length: CELLS }, (_, index) => cell(index))}
      {LINES.map((cells, line) => {
        const closed = isLineClosed(card.marked, line);
        const near = !closed && cells.filter((index) => isMarked(card.marked, index)).length === 2;
        return (
          <span
            key={line}
            className={`line-icon ${near ? 'line-near' : ''}`}
            style={iconPlace(line)}
          >
            <BonusIcon icon={closed ? 'closed' : card.icons[line]} />
          </span>
        );
      })}
    </div>
  );
}
