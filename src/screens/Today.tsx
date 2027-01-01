import type { CSSProperties } from "react";
import { Shape } from "../components/Shape";
import type { TimerRun } from "../components/SessionTimer";
import { Bar, CheckButton, CheckRow, NumberInput, WeekArrows } from "../components/ui";
import { WeekStrip } from "../components/WeekStrip";
import { burst } from "../lib/confetti";
import { mondayIndexOfWeek, mondayOfWeek, weekDates } from "../lib/dates";
import { formatDay, formatNumber, LONG_DAY, plural } from "../lib/format";
import { generateId, milestoneTitle, nextMilestone } from "../lib/milestones";
import {
  awayFields,
  bestRounds,
  canGoAway,
  describeSession,
  extraFoods,
  foodTotals,
  isAwayDay,
  isMealEaten,
  isOptionalSession,
  mainSessionCount,
  planSettings,
  planWeek,
  sessionsForDate,
  slotName,
  snackField,
} from "../lib/plan";
import { MEALS, MENUS, SESSIONS, SNACKS } from "../lib/planData";
import { dayDoc, isOtherWorkout, isSessionDone, planNumber, prepDoc, sessionCount } from "../lib/planLog";
import { quoteForDate } from "../lib/quotes";
import { PERFECT_WEEK_CHECKINS_REQUIRED } from "../lib/types";
import type { useAppState } from "../lib/useAppState";

type App = ReturnType<typeof useAppState>;

export function Today({
  app,
  day,
  onPickDay,
  onMoveDay,
  onStart,
  onToast,
}: {
  app: App;
  day: string;
  onPickDay: (date: string) => void;
  onMoveDay: (days: number) => void;
  onStart: (run: TimerRun) => void;
  onToast: (message: string, undo?: () => void) => void;
}) {
  const { plan: log, today, updatePlan } = app;
  const settings = planSettings(log, today);
  const week = planWeek(settings.start, day);
  const sessions = sessionsForDate(log, day);
  const done = sessionCount(log, day);
  const doc = dayDoc(day);
  const ahead = day > today;
  const away = isAwayDay(log, day);

  const heading = !sessions.length
    ? "Rest day"
    : done >= sessions.length
      ? "All sessions done"
      : day !== today
        ? formatDay(day, LONG_DAY)
        : done >= mainSessionCount(day)
          ? "Main session done"
          : done
            ? `${sessions.length - done} to go today`
            : "Two ten-minute sessions today";

  return (
    <>
      <div className="row sp">
        <div>
          <p className="m">
            {formatDay(day, LONG_DAY)}, week {week}
          </p>
          <h1>{heading}</h1>
        </div>
        <WeekArrows day={day} today={today} onMove={onMoveDay} onToday={() => onPickDay(today)} />
      </div>

      <WeekStrip day={day} log={log} dayState={app.dayState} onPick={onPickDay} />

      {canGoAway(day) && (
        <div className="kit" role="group" aria-label="Where you are training">
          {[false, true].map((option) => (
            <button
              key={String(option)}
              type="button"
              aria-pressed={away === option}
              // Nothing left to swap once every session is ticked.
              disabled={done >= sessions.length}
              onClick={() => updatePlan(doc, awayFields(log, day, option))}
            >
              {option ? "No kettlebell" : "Kettlebell"}
            </button>
          ))}
        </div>
      )}

      <div className={`tiles${sessions.length === 2 ? " pair" : ""}`}>
        {sessions.map((id, slot) => {
          const on = isSessionDone(log, day, slot);
          return (
            <article key={slot} className={`tile ${SESSIONS[id].shape}${on ? " done" : ""}`}>
              <span className="sh">
                <Shape id={SESSIONS[id].shape} />
              </span>
              <span className="s">
                {slotName(day, slot)}
                {isOptionalSession(day, slot) && ", optional"}
              </span>
              <h3>{SESSIONS[id].n}</h3>
              <p className="s">{describeSession(id, week)}</p>
              {bestRounds(log, id) > 0 && <p className="s">Your best: {plural(bestRounds(log, id), "round")}</p>}
              <div className="row">
                <button type="button" className="btn" disabled={ahead} onClick={() => onStart({ session: id, slot, week })}>
                  {on ? "Go again" : "Start timer"}
                </button>
                <CheckButton
                  on={on}
                  label={`${SESSIONS[id].n} done`}
                  disabled={ahead}
                  big={done + 1 >= sessions.length}
                  onToggle={(next) => updatePlan(doc, { [`done.${slot}`]: next })}
                />
              </div>
            </article>
          );
        })}
        {!sessions.length && (
          <div className="rest">
            <h2>Steps only today</h2>
            <p>Let your muscles catch up. A walk still counts, and so does writing the shopping list for Monday.</p>
          </div>
        )}
      </div>

      <StreakSection app={app} day={day} />
      <FoodSection app={app} day={day} onToast={onToast} />

      <section className="two">
        <div>
          <h2>Steps</h2>
          <Steps key={day} steps={planNumber(log, doc, "steps")} onSave={(steps) => updatePlan(doc, { steps })} />
        </div>
        <div>
          <h2>Weigh-in</h2>
          <p className="m" style={{ margin: "12px 0" }}>
            Three or four mornings a week, before eating. The weekly average is what counts.
          </p>
          <label>
            Weight, kg
            <NumberInput
              key={day}
              value={planNumber(log, doc, "kg")}
              min={40}
              max={250}
              step={0.1}
              onSave={(kg) => updatePlan(doc, { kg })}
            />
          </label>
        </div>
      </section>
    </>
  );
}

function StreakSection({ app, day }: { app: App; day: string }) {
  const { plan: log, today } = app;
  const next = nextMilestone(app.milestones, app.currentStreakDays);
  const trainedThisWeek = weekDates(today).filter((d) => app.checkInDates.has(d)).length;
  const other = isOtherWorkout(log, day);
  // Marked done before the plan existed. Those entries are permanent.
  const loggedBefore = app.state.checkIns.some((c) => c.date === day);

  return (
    <section className="two">
      <div>
        <h2>Streak</h2>
        <p style={{ margin: "12px 0 8px" }}>
          <b className="big num">{app.currentStreakDays}</b> {app.currentStreakDays === 1 ? "day" : "days"}
          {next && (
            <span className="m">
              , {next.days - app.currentStreakDays} to go to {milestoneTitle(next)}
            </span>
          )}
        </p>
        {next && <Bar value={app.currentStreakDays} max={next.days} color="red" />}
        <p className="lead">
          {app.isTodayDone ? "Today counts." : "One session makes today count."} You have trained {trainedThisWeek} of{" "}
          {PERFECT_WEEK_CHECKINS_REQUIRED} days this week, and have {plural(app.freezeBank, "freeze")} banked.
        </p>
        <p className="lead m s">“{quoteForDate(today)}”</p>
      </div>
      <div>
        <h2>Anything else?</h2>
        <CheckRow
          on={other || loggedBefore}
          strike={false}
          title="Did a different workout"
          sub="Gym, run or class. Keeps the streak without a kettlebell session."
          disabled={day > today || (loggedBefore && !other)}
          onToggle={(on) => app.updatePlan(dayDoc(day), { other: on })}
        />
        <div className="li">
          <div>
            Extra workouts today
            <br />
            <span className="m s">On top of the plan. These count towards bonus goals.</span>
          </div>
          <button
            type="button"
            className="btn ico"
            disabled={!app.extraWorkoutsToday}
            onClick={app.removeLastExtraWorkoutToday}
            aria-label="Remove an extra workout"
          >
            −
          </button>
          <b className="num" aria-live="polite">{app.extraWorkoutsToday}</b>
          <button
            type="button"
            className="btn ico"
            onClick={(e) => {
              burst(e.currentTarget);
              app.addExtraWorkout();
            }}
            aria-label="Add an extra workout"
          >
            +
          </button>
        </div>
      </div>
    </section>
  );
}

function FoodSection({ app, day, onToast }: { app: App; day: string; onToast: (message: string, undo?: () => void) => void }) {
  const { plan: log, today, updatePlan } = app;
  const { kj: kjTarget, protein: proteinTarget } = planSettings(log, today);
  const { kj, protein } = foodTotals(log, day);
  const doc = dayDoc(day);
  const menu = MENUS[planNumber(log, prepDoc(mondayOfWeek(day)), "menu")] ?? MENUS[0];
  const weekend = mondayIndexOfWeek(day) > 4;
  const snacks = SNACKS.map((_, i) => planNumber(log, doc, snackField(i)));

  function addExtra(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const name = String(data.get("name")).trim();
    if (!name) return;
    updatePlan(doc, {
      [`extra.${generateId()}`]: { n: name, kj: Number(data.get("kj")) || 0, p: Number(data.get("protein")) || 0 },
    });
    form.reset();
    form.querySelector("input")?.focus();
  }

  return (
    <section className="two">
      <div>
        <div className="row sp">
          <h2>Food</h2>
          <span className="m s">Targets are in Progress</span>
        </div>
        <div className="meters">
          <div>
            <div className="row sp">
              <span>
                <b className="big num">{formatNumber(kj)}</b> kJ
              </span>
              <span className="m">
                {kj <= kjTarget ? `${formatNumber(kjTarget - kj)} left` : `${formatNumber(kj - kjTarget)} over`} of{" "}
                {formatNumber(kjTarget)}
              </span>
            </div>
            <Bar value={kj} max={kjTarget} color="blue" />
          </div>
          <div>
            <div className="row sp">
              <span>
                <b className="big num">{formatNumber(protein)}</b> g protein
              </span>
              <span className="m">
                {protein >= proteinTarget ? "Target met" : `${formatNumber(proteinTarget - protein)} g to go`} of{" "}
                {formatNumber(proteinTarget)}
              </span>
            </div>
            <Bar value={protein} max={proteinTarget} color="red" />
          </div>
        </div>
        {MEALS.map((meal, i) => (
          <CheckRow
            key={meal.id}
            on={isMealEaten(log, day, meal.id)}
            title={meal.name}
            sub={weekend ? "Not prepped: aim for about this much" : menu[i]}
            onToggle={(on) => updatePlan(doc, { [`food.${meal.id}`]: on })}
            end={<FoodFigures kj={meal.kj} protein={meal.protein} />}
          />
        ))}
        {extraFoods(log, day).map((food) => (
          <div className="li" key={food.id}>
            <button
              type="button"
              className="btn ico"
              aria-label={`Remove ${food.n}`}
              onClick={() => {
                const field = `extra.${food.id}`;
                updatePlan(doc, { [field]: null });
                onToast(`${food.n} removed`, () => updatePlan(doc, { [field]: { n: food.n, kj: food.kj, p: food.p } }));
              }}
            >
              ×
            </button>
            <div>{food.n}</div>
            <FoodFigures kj={food.kj} protein={food.p} />
          </div>
        ))}
      </div>
      <div>
        <h2>Snacks</h2>
        <p className="m s sub">
          Tap to add. Lunch and dinner cover about 4,600 kJ and 92 g of protein, so go for the high-protein ones: tuna,
          yoghurt, eggs, edamame. Jerky once or twice a day at most.
        </p>
        <div className="chips">
          {SNACKS.map(([name, snackKj], i) => (
            <button
              key={name}
              type="button"
              className="chip"
              onClick={(e) => {
                burst(e.currentTarget);
                updatePlan(doc, { [snackField(i)]: snacks[i] + 1 });
                onToast(`${name} added`, () => updatePlan(doc, { [snackField(i)]: snacks[i] }));
              }}
            >
              {name} <span className="m s">{snackKj} kJ</span>
              {snacks[i] > 0 && <b>{snacks[i]}</b>}
            </button>
          ))}
          {snacks.some(Boolean) && (
            <button
              type="button"
              className="chip"
              onClick={() => {
                const before = Object.fromEntries(snacks.map((n, i) => [snackField(i), n]).filter(([, n]) => n));
                updatePlan(doc, Object.fromEntries(Object.keys(before).map((field) => [field, 0])));
                onToast("Snacks cleared", () => updatePlan(doc, before));
              }}
            >
              Clear snacks
            </button>
          )}
        </div>
        <form className="form" onSubmit={addExtra}>
          <label className="all">
            Something else
            <input name="name" placeholder="Flat white" maxLength={60} required />
          </label>
          <label>
            Energy, kJ
            <input name="kj" type="number" inputMode="numeric" min={0} max={21000} required />
          </label>
          <label>
            Protein, g
            <input name="protein" type="number" inputMode="numeric" min={0} max={400} />
          </label>
          <button className="btn">Add</button>
        </form>
      </div>
    </section>
  );
}

function FoodFigures({ kj, protein }: { kj: number; protein: number }) {
  return (
    <span className="m s num end">
      {formatNumber(kj)} kJ
      <br />
      {formatNumber(protein)} g
    </span>
  );
}

function Steps({ steps, onSave }: { steps: number; onSave: (steps: number | null) => void }) {
  return (
    <>
      <p style={{ margin: "12px 0 8px" }}>
        <b className="big num">{formatNumber(steps)}</b>{" "}
        <span className="m">
          {steps >= 8000
            ? "Past the top of your range"
            : steps >= 5000
              ? "In your 5,000–8,000 range"
              : "Your usual range is 5,000–8,000"}
        </span>
      </p>
      <Bar value={steps} max={8000} color="yel" />
      <div className="row nowrap" style={{ marginTop: 14 } as CSSProperties}>
        <NumberInput value={steps} min={0} max={100000} placeholder="Steps" aria-label="Steps" onSave={onSave} />
        <button type="button" className="btn" style={{ flex: "none" }} onClick={() => onSave(steps + 1000)}>
          +1,000
        </button>
      </div>
    </>
  );
}
