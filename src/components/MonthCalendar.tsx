import { mondayIndexOfWeek, monthDates, monthLabel } from "../lib/dates";
import { DAY_NAMES, formatDay } from "../lib/format";
import type { DayState } from "../lib/streak";

export function MonthCalendar({
  month,
  today,
  firstTrained,
  dayState,
  onOpen,
}: {
  month: string;
  today: string;
  firstTrained?: string;
  dayState: (date: string) => DayState;
  onOpen: (date: string) => void;
}) {
  const dates = monthDates(month);
  return (
    <div>
      <h3>{monthLabel(month)}</h3>
      <div className="cal">
        {DAY_NAMES.map((name) => (
          <span key={name} className="s m">
            {name}
          </span>
        ))}
        {dates.map((date, i) => {
          const state = firstTrained && date >= firstTrained ? dayState(date) : "empty";
          const look = state === "done" || state === "frozen" || state === "gimme" ? state : "";
          const words = {
            done: "workout done",
            frozen: "covered by a freeze",
            gimme: "gimme day",
            missed: "missed",
            empty: "nothing logged",
          }[state];
          return (
            <button
              key={date}
              type="button"
              className={`${look}${date === today ? " today" : ""}`}
              style={i === 0 ? { gridColumnStart: mondayIndexOfWeek(date) + 1 } : undefined}
              disabled={date > today}
              aria-label={`${formatDay(date)}, ${words}`}
              title={`${formatDay(date)}: ${words}`}
              onClick={() => onOpen(date)}
            >
              {state === "done" && "✓"}
            </button>
          );
        })}
      </div>
    </div>
  );
}
