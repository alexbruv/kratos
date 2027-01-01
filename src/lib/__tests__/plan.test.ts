import { describe, expect, it } from "vitest";
import {
  bestRounds,
  describeSession,
  extraFoods,
  foodTotals,
  latestWeight,
  planSettings,
  planWeek,
  preppedMealsEaten,
  segmentAt,
  sessionSegments,
  shoppingProgress,
  weightAdvice,
} from "../plan";
import {
  dayDoc,
  isStepsGoalHit,
  isWorkoutDone,
  mergePlans,
  normalizePlan,
  plansEqual,
  prepDoc,
  setPlanFields,
  trainedDates,
  workoutFields,
} from "../planLog";
import type { PlanLog } from "../planLog";
import { AWAY_VERSION, EXERCISES, SESSIONS } from "../planData";
import type { SessionId } from "../planData";

const TODAY = "2026-12-23"; // a Wednesday

function logOf(docs: Record<string, Record<string, unknown>>): PlanLog {
  return Object.entries(docs).reduce((log, [id, values]) => setPlanFields(log, id, values, 1), {} as PlanLog);
}

describe("plan log", () => {
  it("lets the newest change to a field win in either merge order, including clearing it", () => {
    const base = setPlanFields({}, "day-x", { "done.0": true }, 100);
    const cleared = setPlanFields(base, "day-x", { "done.0": false }, 200);
    expect(mergePlans(base, cleared)["day-x"]["done.0"][0]).toBe(false);
    expect(mergePlans(cleared, base)["day-x"]["done.0"][0]).toBe(false);
  });

  it("agrees on a winner when both sides changed at the same instant", () => {
    const a = setPlanFields({}, "d", { steps: 1000 }, 5);
    const b = setPlanFields({}, "d", { steps: 2000 }, 5);
    expect(plansEqual(mergePlans(a, b), mergePlans(b, a))).toBe(true);
  });

  it("never stamps a change older than the value it replaces, even with a slow clock", () => {
    const ahead = setPlanFields({}, "d", { steps: 1 }, 1000);
    const behind = setPlanFields(ahead, "d", { steps: 2 }, 10);
    expect(mergePlans(ahead, behind).d.steps[0]).toBe(2);
  });

  it("drops malformed documents and fields", () => {
    expect(normalizePlan(null)).toEqual({});
    expect(normalizePlan({ a: "x", b: { ok: [1, 2], bad: 3, worse: [1] } })).toEqual({ b: { ok: [1, 2] } });
  });
});

describe("trainedDates", () => {
  it("counts old check-ins, any one session, and other workouts, but not food or un-ticked sessions", () => {
    const plan = logOf({
      [dayDoc("2026-12-20")]: { "food.l": true, steps: 9000 },
      [dayDoc("2026-12-21")]: { "done.3": true },
      [dayDoc("2026-12-22")]: { other: true },
      [dayDoc("2026-12-23")]: { "done.0": false },
    });
    expect([...trainedDates({ checkIns: [{ date: "2026-09-01" }], plan })].sort()).toEqual([
      "2026-09-01",
      "2026-12-21",
      "2026-12-22",
    ]);
  });

  it("copes with a payload from before the plan existed", () => {
    expect(trainedDates({ checkIns: [{ date: TODAY }] })).toEqual(new Set([TODAY]));
    expect(trainedDates({})).toEqual(new Set());
  });
});

describe("plan week and sessions", () => {
  it("snaps the start to its Monday and counts weeks from there", () => {
    const { start } = planSettings(logOf({ settings: { start: "2026-12-10" } }), TODAY);
    expect(start).toBe("2026-12-07");
    expect(planWeek(start, "2026-12-13")).toBe(1);
    expect(planWeek(start, "2026-12-14")).toBe(2);
    expect(planWeek(start, "2026-11-01")).toBe(1);
  });

  it("starts from the first logged day when no start is set", () => {
    expect(planSettings(logOf({ [dayDoc("2026-12-16")]: { steps: 1 } }), TODAY).start).toBe("2026-12-14");
    expect(planSettings({}, TODAY).start).toBe("2026-12-21");
  });

  it("makes every session a warm-up and one unbroken AMRAP", () => {
    for (const [id, session] of Object.entries(SESSIONS)) {
      const seconds = sessionSegments(id as SessionId).map((s) => s.seconds);
      expect(seconds, id).toEqual([60, id.endsWith("Long") ? 1200 : 600]);
      expect(session.amrap.length, id).toBeGreaterThanOrEqual(3);
    }
  });

  it("has no push-ups anywhere", () => {
    expect(JSON.stringify([SESSIONS, EXERCISES])).not.toMatch(/push-?up/i);
  });

  it("needs no kettlebell for the away versions, and has a guide for every exercise", () => {
    for (const id of Object.values(AWAY_VERSION)) {
      const text = JSON.stringify([describeSession(id), sessionSegments(id)]);
      expect(text).not.toMatch(/bell|goblet|swing|halo|carry|press/i);
    }
    for (const session of Object.values(SESSIONS)) for (const ex of session.ex) expect(EXERCISES[ex], ex).toBeDefined();
  });

  it("finds the segment for an elapsed time, and runs off the end when finished", () => {
    const segments = sessionSegments("kbLegs"); // 60 s warm-up, then 600 s
    expect(segmentAt(segments, 59.9).index).toBe(0);
    expect(segmentAt(segments, 60)).toEqual({ index: 1, into: 0 });
    expect(segmentAt(segments, 660).index).toBe(2);
  });
});

describe("daily ticks", () => {
  it("ticks and un-ticks a workout, including days logged as several sessions", () => {
    const ticked = setPlanFields({}, dayDoc(TODAY), workoutFields({}, TODAY, true));
    expect(isWorkoutDone(ticked, TODAY)).toBe(true);
    const old = logOf({ [dayDoc(TODAY)]: { "done.1": true, "done.3": true, other: true } });
    expect(isWorkoutDone(old, TODAY)).toBe(true);
    expect(isWorkoutDone(setPlanFields(old, dayDoc(TODAY), workoutFields(old, TODAY, false)), TODAY)).toBe(false);
  });

  it("reads the steps tick, and step counts typed in before it existed", () => {
    const hit = (steps: unknown) => isStepsGoalHit(logOf({ [dayDoc(TODAY)]: { steps } }), TODAY);
    expect([true, false, 9000, 8000, 7999, null].map(hit)).toEqual([true, false, true, true, false, false]);
  });
});

describe("food and prep", () => {
  it("adds up meals, repeated snacks and extras, skipping removed ones", () => {
    const log = logOf({
      [dayDoc(TODAY)]: {
        "food.l": true,
        "food.d": false,
        "food.s4": 2,
        "extra.a": { n: "Flat white", kj: 500, p: 8 },
        "extra.b": null,
      },
    });
    expect(foodTotals(log, TODAY)).toEqual({ kj: 2340 + 1000 + 500, protein: 48 + 30 + 8 });
    expect(extraFoods(log, TODAY)).toHaveLength(1);
  });

  it("counts eaten prepped meals for Monday to Friday only", () => {
    const log = logOf({
      [dayDoc("2026-12-21")]: { "food.l": true, "food.d": true },
      [dayDoc("2026-12-26")]: { "food.l": true },
    });
    expect(preppedMealsEaten(log, "2026-12-21")).toBe(2);
  });

  it("includes your own items in the shopping count", () => {
    const empty = shoppingProgress({}, "2026-12-21");
    const log = logOf({ [prepDoc("2026-12-21")]: { "shop.0-0": true, "own.a": { n: "Kimchi", on: true } } });
    expect(shoppingProgress(log, "2026-12-21")).toEqual({ got: 2, total: empty.total + 1 });
  });
});

describe("weight", () => {
  const weigh = (values: Record<string, number>) =>
    logOf(Object.fromEntries(Object.entries(values).map(([d, kg]) => [dayDoc(d), { kg }])));

  it("asks for more weigh-ins before giving advice", () => {
    expect(weightAdvice(weigh({ "2026-12-21": 80 }), TODAY)).toMatch(/at least twice/);
  });

  it("reads the week-on-week change", () => {
    const at = (now: number) =>
      weightAdvice(weigh({ "2026-12-14": 80, "2026-12-15": 80, "2026-12-21": now, "2026-12-22": now }), TODAY);
    expect(at(79.4)).toMatch(/on track/);
    expect(at(78)).toMatch(/faster than planned/);
    expect(at(79.9)).toMatch(/slow week/);
  });

  it("averages the latest week with a weigh-in", () => {
    expect(latestWeight(weigh({ "2026-12-14": 90, "2026-12-21": 80, "2026-12-22": 81 }))).toBe(80.5);
    expect(latestWeight({})).toBeUndefined();
  });

  it("keeps the best round count per session", () => {
    const log = logOf({ [dayDoc("2026-12-21")]: { "rounds.kbLegs": 4 }, [dayDoc("2026-12-23")]: { "rounds.kbLegs": 3 } });
    expect(bestRounds(log, "kbLegs")).toBe(4);
    expect(bestRounds(log, "kbPush")).toBe(0);
  });
});
