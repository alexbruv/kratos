import { Shape } from "../components/Shape";
import { Bar, CheckButton, CheckRow, NumberInput, WeekArrows } from "../components/ui";
import { WeekStrip } from "../components/WeekStrip";
import { burst } from "../lib/confetti";
import { mondayIndexOfWeek, mondayOfWeek, weekDates } from "../lib/dates";
import { formatDay, formatNumber, LONG_DAY, plural } from "../lib/format";
import { generateId, milestoneTitle, nextMilestone } from "../lib/milestones";
import { extraFoods, foodTotals, isMealEaten, planSettings, planWeek, snackField } from "../lib/plan";
import { MEALS, MENUS, SNACKS } from "../lib/planData";
import { dayDoc, isStepsGoalHit, planNumber, prepDoc, workoutFields } from "../lib/planLog";
import { quoteForDate } from "../lib/quotes";
import { PERFECT_WEEK_CHECKINS_REQUIRED } from "../lib/types";
import type { useAppState } from "../lib/useAppState";

type App = ReturnType<typeof useAppState>;

export function Today({
  app,
  day,
  onPickDay,
  onMoveDay,
  onToast,
}: {
  app: App;
  day: string;
  onPickDay: (date: string) => void;
  onMoveDay: (days: number) => void;
  onToast: (message: string, undo?: () => void) => void;
}) {
  const { plan: log, today, updatePlan } = app;
  const doc = dayDoc(day);
  const ahead = day > today;
  const done = app.checkInDates.has(day);
  // Marked done before the plan existed. Those entries are permanent.
  const locked = app.state.checkIns.some((c) => c.date === day);
  const stepsHit = isStepsGoalHit(log, day);

  function toggleWorkout(on: boolean) {
    const fields = workoutFields(log, day, on);
    updatePlan(doc, fields);
    if (!on) {
      const before = Object.fromEntries(Object.keys(fields).map((field) => [field, true]));
      onToast("Workout un-ticked", () => updatePlan(doc, before));
    }
  }

  const heading =
    day !== today
      ? formatDay(day, LONG_DAY)
      : done
        ? stepsHit
          ? "Workout and steps done"
          : "Workout done"
        : "Worked out yet?";

  return (
    <>
      <div className="row sp">
        <div>
          <p className="m">
            {formatDay(day, LONG_DAY)}, week {planWeek(planSettings(log, today).start, day)}
          </p>
          <h1>{heading}</h1>
        </div>
        <WeekArrows day={day} today={today} onMove={onMoveDay} onToday={() => onPickDay(today)} />
      </div>

      <WeekStrip day={day} dayState={app.dayState} onPick={onPickDay} />

      <div className="tiles pair">
        <article className={`tile A${done ? " done" : ""}`}>
          <span className="sh">
            <Shape id="K" />
          </span>
          <h3>Workout</h3>
          <p className="s">Anything counts: kettlebell, gym, a run, or one you’ve saved.</p>
          <div className="row">
            <b>{done ? "Done" : "Not yet"}</b>
            <CheckButton on={done} label="Workout done" disabled={ahead || locked} big onToggle={toggleWorkout} />
          </div>
        </article>
        <article className={`tile C${stepsHit ? " done" : ""}`}>
          <span className="sh">
            <Shape id="C" />
          </span>
          <h3>Steps goal</h3>
          <p className="s">Tick it if you hit your steps goal.</p>
          <div className="row">
            <b>{stepsHit ? "Hit" : "Not yet"}</b>
            <CheckButton
              on={stepsHit}
              label="Steps goal hit"
              disabled={ahead}
              onToggle={(steps) => updatePlan(doc, { steps })}
            />
          </div>
        </article>
      </div>

      <StreakSection app={app} day={day} />
      <FoodSection app={app} day={day} onToast={onToast} />

    </>
  );
}

function StreakSection({ app, day }: { app: App; day: string }) {
  const { plan: log, today } = app;
  const next = nextMilestone(app.milestones, app.currentStreakDays);
  const trainedThisWeek = weekDates(today).filter((d) => app.checkInDates.has(d)).length;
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
          {app.isTodayDone ? "Today counts." : "A workout makes today count."} You have trained {trainedThisWeek} of{" "}
          {PERFECT_WEEK_CHECKINS_REQUIRED} days this week, and have {plural(app.freezeBank, "freeze")} banked.
        </p>
        <p className="lead m s">“{quoteForDate(today)}”</p>
      </div>
      <div>
        <h2>Anything else?</h2>
        <div className="li">
          <div>
            Extra workouts today
            <br />
            <span className="m s">More than one in a day. These count towards bonus goals.</span>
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
        <label style={{ display: "block", marginTop: 20 }}>
          Weigh-in, kg
          <NumberInput
            key={day}
            value={planNumber(log, dayDoc(day), "kg")}
            min={40}
            max={250}
            step={0.1}
            onSave={(kg) => app.updatePlan(dayDoc(day), { kg })}
          />
        </label>
        <p className="m s">Three or four mornings a week, before eating. The weekly average is what counts.</p>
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
