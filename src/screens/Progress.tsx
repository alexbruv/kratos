import { MonthCalendar } from "../components/MonthCalendar";
import { NumberInput } from "../components/ui";
import { WeightChart } from "../components/WeightChart";
import { lastNMonths, monthsBetween, weekDates } from "../lib/dates";
import { bestRounds, latestWeight, planSettings, mainSessionCount, weightAdvice } from "../lib/plan";
import { dayDoc, loggedDates, planNumber, sessionCount, SETTINGS_DOC } from "../lib/planLog";
import { monthlyRecap } from "../lib/stats";
import type { useAppState } from "../lib/useAppState";

const MIN_MONTHS_SHOWN = 3;

export function Progress({ app, onOpenDay }: { app: ReturnType<typeof useAppState>; onOpenDay: (date: string) => void }) {
  const { plan: log, today, checkInDates, updatePlan } = app;
  const settings = planSettings(log, today);
  const { startWeight, goalWeight } = settings;
  const latest = latestWeight(log);
  const current = latest ?? startWeight;
  const toGo = Math.max(0, current - goalWeight).toFixed(1);
  const lost = startWeight - current;

  const heading = !startWeight || !goalWeight
    ? "Set your start and goal weight"
    : latest === undefined
      ? `${startWeight} to ${goalWeight} kg`
      : lost > 0.05
        ? `${lost.toFixed(1)} kg down, ${toGo} to go`
        : `${toGo} kg to go`;

  const dates = loggedDates(log);
  const thisWeek = weekDates(today).reduce((sum, d) => sum + sessionCount(log, d), 0);
  const allSessions = dates.reduce((sum, d) => sum + sessionCount(log, d), 0);
  const lastWaist = dates.filter((d) => planNumber(log, dayDoc(d), "waist")).at(-1);
  const recap = monthlyRecap(today, checkInDates, app.protectedDates, today);

  const firstTrained = [...checkInDates].sort()[0] as string | undefined;
  const months = lastNMonths(
    today,
    Math.max(MIN_MONTHS_SHOWN, firstTrained ? monthsBetween(firstTrained, today) + 1 : 0),
  ).reverse();

  const figures: [value: number | string, label: string][] = [
    [thisWeek, `of ${weekDates(today).reduce((sum, d) => sum + mainSessionCount(d), 0)} sessions this week`],
    [allSessions, "sessions in total"],
    [`${recap.daysTrained}/${recap.daysElapsed}`, `days trained in ${recap.monthLabel.split(" ")[0]}`],
    [app.totalDays, "days trained in total"],
    [app.longestStreakDays, "longest streak, days"],
    [bestRounds(log, "kbLegs") || "–", "best Leg cycle rounds"],
    [bestRounds(log, "kbPush") || "–", "best Push and pull rounds"],
    [lastWaist ? planNumber(log, dayDoc(lastWaist), "waist") : "–", "waist, cm"],
  ];

  const saveTarget = (field: string) => (value: number | null) => updatePlan(SETTINGS_DOC, { [field]: value });

  return (
    <>
      <h1>{heading}</h1>
      <p className="lead">
        {startWeight && goalWeight
          ? weightAdvice(log, today)
          : "Fill in both under “Your numbers” below and the chart will show the range to aim for each week."}
      </p>
      {(current > 0 || goalWeight > 0) && (
        <div style={{ marginTop: 20 }}>
          <WeightChart log={log} settings={settings} />
        </div>
      )}

      <div className="figs">
        {figures.map(([value, label]) => (
          <div key={label}>
            <b className="big num">{value}</b>
            <p className="m">{label}</p>
          </div>
        ))}
      </div>

      <section>
        <h2>Your numbers</h2>
        <div className="form">
          <label>
            Start weight, kg
            <NumberInput value={startWeight} min={40} max={250} step={0.1} onSave={saveTarget("startWeight")} />
          </label>
          <label>
            Goal weight, kg
            <NumberInput value={goalWeight} min={40} max={250} step={0.1} onSave={saveTarget("goalWeight")} />
          </label>
          <label>
            Waist today, cm
            <NumberInput
              value={planNumber(log, dayDoc(today), "waist")}
              min={40}
              max={250}
              step={0.5}
              onSave={(waist) => updatePlan(dayDoc(today), { waist })}
            />
          </label>
          <label>
            Plan started
            <input
              type="date"
              value={settings.start}
              max={today}
              onChange={(e) => e.target.value && updatePlan(SETTINGS_DOC, { start: e.target.value })}
            />
          </label>
          <label>
            Energy a day, kJ
            <NumberInput value={settings.kj} min={6300} max={21000} onSave={saveTarget("kj")} />
          </label>
          <label>
            Protein a day, g
            <NumberInput value={settings.protein} min={50} max={400} onSave={saveTarget("protein")} />
          </label>
        </div>
        <p className="m s lead">
          The start date sets your plan week, so change it if you began earlier. When you reach your goal, set a new one and
          work the kilojoules out again: your weight in kg × 92–100.
        </p>
      </section>

      <section>
        <h2>Every day</h2>
        <p className="m s sub">The number is sessions done. Tap a day to open it.</p>
        <div className="key s">
          <span>
            <i className="l1" />
            <i className="l2" />
            <i className="l3" /> Part of the plan
          </span>
          <span>
            <i className="l4" /> All of it
          </span>
          <span>
            <i className="other" /> Other workout
          </span>
          <span>
            <i className="gimme" /> Gimme day
          </span>
          <span>
            <i className="frozen" /> Freeze used
          </span>
        </div>
        <div className="months">
          {months.map((month) => (
            <MonthCalendar
              key={month}
              month={month}
              today={today}
              firstTrained={firstTrained}
              sessionsOn={(date) => sessionCount(log, date)}
              dayState={app.dayState}
              onOpen={onOpenDay}
            />
          ))}
        </div>
      </section>
    </>
  );
}
