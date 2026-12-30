import { mondayIndexOfWeek, weekDates } from "../lib/dates";
import { DAY_NAMES, formatDay, LONG_DAY } from "../lib/format";
import { sessionsForDate } from "../lib/plan";
import { isSessionDone, sessionCount } from "../lib/planLog";
import type { PlanLog } from "../lib/planLog";
import type { DayState } from "../lib/streak";

const STATE_WORDS: Partial<Record<DayState, string>> = {
  done: ", other workout",
  frozen: ", covered by a freeze",
  gimme: ", gimme day",
};

export function WeekStrip({
  day,
  log,
  dayState,
  onPick,
}: {
  day: string;
  log: PlanLog;
  dayState: (date: string) => DayState;
  onPick: (date: string) => void;
}) {
  return (
    <div className="week">
      {weekDates(day).map((date) => {
        const i = mondayIndexOfWeek(date);
        const count = sessionCount(log, date);
        const state = dayState(date);
        // Days with sessions show which ones; a day covered some other way shows that instead.
        const pill = count > 0 ? null : state === "done" ? "other" : state === "frozen" || state === "gimme" ? state : null;
        return (
          <button
            key={date}
            type="button"
            aria-pressed={date === day}
            aria-label={`${formatDay(date, LONG_DAY)}, ${count} sessions done${count ? "" : (STATE_WORDS[state] ?? "")}`}
            onClick={() => onPick(date)}
          >
            <span className="s">{DAY_NAMES[i]}</span>
            <span>{Number(date.slice(8))}</span>
            <span className="dots">
              {pill ? (
                <i className={pill} />
              ) : (
                sessionsForDate(log, date).map((_, slot) => <i key={slot} className={isSessionDone(log, date, slot) ? "on" : undefined} />)
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
