import type { CSSProperties } from "react";
import { Bar, CheckRow, WeekArrows } from "../components/ui";
import { burst } from "../lib/confetti";
import { addDaysStr, mondayOfWeek } from "../lib/dates";
import { DAY_NAMES, formatDay } from "../lib/format";
import { generateId } from "../lib/milestones";
import { isMealEaten, ownItems, preppedMealsEaten, shopField, shoppingProgress } from "../lib/plan";
import { COOK_STEPS, MEALS, MENUS, RECIPES, SHOPPING } from "../lib/planData";
import { dayDoc, planNumber, planValue, prepDoc } from "../lib/planLog";
import type { useAppState } from "../lib/useAppState";

export function Meals({
  app,
  day,
  onPickDay,
  onMoveDay,
  onToast,
}: {
  app: ReturnType<typeof useAppState>;
  day: string;
  onPickDay: (date: string) => void;
  onMoveDay: (days: number) => void;
  onToast: (message: string, undo?: () => void) => void;
}) {
  const { plan: log, today, updatePlan } = app;
  const monday = mondayOfWeek(day);
  const doc = prepDoc(monday);
  const menu = planNumber(log, doc, "menu");
  const ticked = (field: string) => planValue(log, doc, field) === true;
  const { got, total } = shoppingProgress(log, monday);
  const cooked = COOK_STEPS.filter((_, i) => ticked(`cook.${i}`)).length;
  const left = 10 - preppedMealsEaten(log, monday);
  const tonight = today === addDaysStr(monday, 2);

  function addOwn(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const name = String(new FormData(form).get("item")).trim();
    if (!name) return;
    updatePlan(doc, { [`own.${generateId()}`]: { n: name, on: false } });
    form.reset();
  }

  return (
    <>
      <div className="row sp">
        <div>
          <p className="m">Week of {formatDay(monday, { day: "numeric", month: "long" })}</p>
          <h1>{left ? `${left} ${left === 1 ? "meal" : "meals"} left to eat` : "All ten meals eaten"}</h1>
        </div>
        <WeekArrows day={day} today={today} onMove={onMoveDay} onToday={() => onPickDay(today)} />
      </div>

      <div className="box">
        {DAY_NAMES.slice(0, 5).map((name) => (
          <span key={name}>{name}</span>
        ))}
        {MEALS.map((meal, row) =>
          DAY_NAMES.slice(0, 5).map((name, i) => {
            const date = addDaysStr(monday, i);
            const eaten = isMealEaten(log, date, meal.id);
            return (
              <button
                key={`${meal.id}${name}`}
                type="button"
                className="tub"
                style={{ "--c": row ? "var(--blue)" : "var(--yel)", "--o": row ? "#fff" : "var(--dark)" } as CSSProperties}
                aria-pressed={eaten}
                aria-label={`${name} ${meal.name.toLowerCase()} eaten`}
                onClick={(e) => {
                  if (!eaten) burst(e.currentTarget);
                  updatePlan(dayDoc(date), { [`food.${meal.id}`]: !eaten });
                }}
              >
                {meal.name}
                <br />
                {eaten ? "Eaten" : i < 3 ? "Fridge" : "Freezer"}
              </button>
            );
          }),
        )}
      </div>
      <p className={tonight ? undefined : "m"} style={{ marginTop: 12, fontWeight: tonight ? 600 : undefined }}>
        {tonight ? "Tonight: move" : "On Wednesday night, move"} the Thursday and Friday meals from the freezer to the fridge.
        Reheat until steaming hot all the way through, once only.
      </p>

      <section>
        <label style={{ maxWidth: 520 }}>
          This week’s menu
          <select value={menu} onChange={(e) => updatePlan(doc, { menu: Number(e.target.value) })}>
            {MENUS.map(([lunch, dinner], i) => (
              <option key={lunch} value={i}>
                {i + 1}. {lunch} / {dinner}
              </option>
            ))}
          </select>
        </label>
        {menu > 0 && (
          <p className="lead">
            The shopping list, timeline and recipes below are for menu 1. Use the same method, tick what you still need and add
            the rest under “Your own items”.
          </p>
        )}
      </section>

      <section className="two">
        <div>
          <div className="row sp">
            <h2>Shopping</h2>
            <b className="num">
              {got} of {total}
            </b>
          </div>
          <div style={{ margin: "12px 0" }}>
            <Bar value={got} max={total} color="red" />
          </div>
          {SHOPPING.map(([aisle, items], x) => (
            <div key={aisle} style={{ marginTop: 18 }}>
              <h3>{aisle}</h3>
              {items.map(
                (item, y) =>
                  item && (
                    <CheckRow
                      key={item}
                      on={ticked(shopField(x, y))}
                      title={item}
                      onToggle={(on) => updatePlan(doc, { [shopField(x, y)]: on })}
                    />
                  ),
              )}
            </div>
          ))}
          <h3 style={{ marginTop: 18 }}>Your own items</h3>
          {ownItems(log, monday).map((item) => {
            const field = `own.${item.id}`;
            return (
              <CheckRow
                key={item.id}
                on={item.on}
                title={item.n}
                onToggle={(on) => updatePlan(doc, { [field]: { n: item.n, on } })}
                end={
                  <button
                    type="button"
                    className="btn ico"
                    aria-label={`Remove ${item.n}`}
                    onClick={() => {
                      updatePlan(doc, { [field]: null });
                      onToast(`${item.n} removed`, () => updatePlan(doc, { [field]: { n: item.n, on: item.on } }));
                    }}
                  >
                    ×
                  </button>
                }
              />
            );
          })}
          <form className="row nowrap" style={{ marginTop: 12 }} onSubmit={addOwn}>
            <input name="item" aria-label="Item to add" placeholder="Kimchi" maxLength={80} required />
            <button className="btn">Add</button>
          </form>
        </div>
        <div>
          <div className="row sp">
            <h2>Monday cook-up</h2>
            <b className="num">
              {cooked} of {COOK_STEPS.length}
            </b>
          </div>
          <div style={{ margin: "12px 0" }}>
            <Bar value={cooked} max={COOK_STEPS.length} color="blue" />
          </div>
          {COOK_STEPS.map(([clock, step], i) => (
            <CheckRow
              key={clock}
              on={ticked(`cook.${i}`)}
              title={step}
              sub={`${clock} on the clock`}
              onToggle={(on) => updatePlan(doc, { [`cook.${i}`]: on })}
            />
          ))}
          <h2 style={{ marginTop: 36 }}>Recipes</h2>
          {RECIPES.map(([name, summary, ingredients, method]) => (
            <details key={name}>
              <summary>{name}</summary>
              <div className="in">
                <p className="m">{summary}</p>
                <ul>
                  {ingredients.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
                <h3>Method</h3>
                <ol>
                  {method.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ol>
              </div>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}
