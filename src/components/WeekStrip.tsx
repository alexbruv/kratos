import { mondayIndexOfWeek, weekDates } from "../lib/dates";
import { DAY_NAMES, formatDay, LONG_DAY } from "../lib/format";
import type { DayState } from "../lib/streak";

const STATE_WORDS: Partial<Record<DayState, string>> = {
  done: ", workout done",
  frozen: ", covered by a freeze",
  gimme: ", gimme day",
};

export function WeekStrip({
  day,
  dayState,
  onPick,
}: {
  day: string;
  dayState: (date: string) => DayState;
  onPick: (date: string) => void;
}) {
  return (
    <div className="week">
      {weekDates(day).map((date) => {
        const i = mondayIndexOfWeek(date);
        const state = dayState(date);
        return (
          <button
            key={date}
            type="button"
            aria-pressed={date === day}
            aria-label={`${formatDay(date, LONG_DAY)}${STATE_WORDS[state] ?? ""}`}
            onClick={() => onPick(date)}
          >
            <span className="s">{DAY_NAMES[i]}</span>
            <span>{Number(date.slice(8))}</span>
            <span className="dots">
              <i className={state === "done" ? "on" : state === "frozen" || state === "gimme" ? state : undefined} />
            </span>
          </button>
        );
      })}
    </div>
  );
}
