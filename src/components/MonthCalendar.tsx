import { mondayIndexOfWeek, monthDates, monthLabel } from "../lib/dates";
import { DAY_NAMES, formatDay, plural } from "../lib/format";
import { dayLevel } from "../lib/plan";
import type { DayState } from "../lib/streak";

export function MonthCalendar({
  month,
  today,
  firstTrained,
  sessionsOn,
  dayState,
  onOpen,
}: {
  month: string;
  today: string;
  firstTrained?: string;
  sessionsOn: (date: string) => number;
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
          const count = sessionsOn(date);
          const state = firstTrained && date >= firstTrained ? dayState(date) : "empty";
          const look = count ? `l${dayLevel(date, count)}` : state === "done" ? "other" : state === "frozen" || state === "gimme" ? state : "";
          const words = count
            ? plural(count, "session")
            : { done: "other workout", frozen: "covered by a freeze", gimme: "gimme day", missed: "missed", empty: "nothing logged" }[state];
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
              {count || (look === "other" ? "✓" : "")}
            </button>
          );
        })}
      </div>
    </div>
  );
}
