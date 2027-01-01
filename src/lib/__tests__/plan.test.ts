import { describe, expect, it } from "vitest";
import {
  awayFields,
  bestRounds,
  canGoAway,
  dayLevel,
  isAwayDay,
  isOptionalSession,
  mainSessionCount,
  describeSession,
  extraFoods,
  foodTotals,
  latestWeight,
  planSettings,
  planWeek,
  preppedMealsEaten,
  segmentAt,
  sessionSegments,
  sessionsForDate,
  shoppingProgress,
  weightAdvice,
} from "../plan";
import { dayDoc, mergePlans, normalizePlan, plansEqual, prepDoc, setPlanFields, trainedDates } from "../planLog";
import type { PlanLog } from "../planLog";
import { AWAY_VERSION, EXERCISES, PLANS, SESSIONS } from "../planData";
import type { HomeSessionId } from "../planData";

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

  it("has two sessions a day, one optional on Saturday, none on Sunday", () => {
    expect(sessionsForDate({}, "2027-01-04")).toEqual(["kbSwing", "kbPush"]);
    expect(sessionsForDate({}, "2027-01-10")).toEqual([]);
    expect([isOptionalSession("2027-01-09", 0), isOptionalSession("2027-01-09", 1)]).toEqual([false, true]);
    const week = ["04", "05", "06", "07", "08", "09", "10"].map((d) => mainSessionCount(`2027-01-${d}`));
    expect(week).toEqual([2, 2, 2, 2, 2, 1, 0]);
  });

  it("keeps earlier plans for the days they covered", () => {
    expect(sessionsForDate({}, "2026-12-29")).toEqual(["A", "E", "C", "D"]);
    expect(sessionsForDate({}, "2026-12-30")).toEqual(["swing", "legs"]);
    expect(sessionsForDate({}, "2027-01-01")).toEqual(["swing", "upper"]);
    expect(sessionsForDate({}, "2027-01-02")).toEqual(["kbSwing", "kbLegs"]);
    const away = setPlanFields({}, dayDoc("2026-12-30"), { "away.1": true });
    expect(sessionsForDate(away, "2026-12-30")).toEqual(["swing", "legsAway"]);
    expect(mainSessionCount("2026-12-26")).toBe(2);
    expect([1, 2, 3, 4].map((n) => dayLevel("2026-12-29", n))).toEqual([1, 2, 3, 4]);
    expect([1, 2, 4].map((n) => dayLevel("2026-12-30", n))).toEqual([2, 4, 4]);
  });

  it("makes every planned session a warm-up and one unbroken ten-minute AMRAP", () => {
    for (const id of new Set(PLANS[0].week.flat())) {
      for (const version of [id, AWAY_VERSION[id as HomeSessionId]]) {
        const [warmUp, amrap, ...rest] = sessionSegments(version, 1);
        expect([warmUp.seconds, amrap.seconds, rest.length], version).toEqual([60, 600, 0]);
        expect(amrap.list!.length, version).toBeGreaterThanOrEqual(3);
      }
    }
    expect(sessionSegments("kbLong", 1)[1].seconds).toBe(1200);
  });

  it("needs no kettlebell for the away versions, and has a guide for every exercise", () => {
    for (const id of Object.values(AWAY_VERSION)) {
      const text = JSON.stringify([describeSession(id, 1), sessionSegments(id, 1)]);
      expect(text).not.toMatch(/bell|goblet|swing|halo|carry|press/i);
    }
    for (const session of Object.values(SESSIONS)) for (const ex of session.ex) expect(EXERCISES[ex], ex).toBeDefined();
  });

  it("swaps what is left of the day to no-kettlebell and leaves finished sessions alone", () => {
    const day = "2027-01-04";
    let log = setPlanFields({}, dayDoc(day), { "done.0": true });
    log = setPlanFields(log, dayDoc(day), awayFields(log, day, true));
    expect(sessionsForDate(log, day)).toEqual(["kbSwing", "bwPush"]);
    expect(isAwayDay(log, day)).toBe(true);
    log = setPlanFields(log, dayDoc(day), awayFields(log, day, false));
    expect(sessionsForDate(log, day)).toEqual(["kbSwing", "kbPush"]);
    expect(isAwayDay(log, day)).toBe(false);
    expect(canGoAway("2027-01-10")).toBe(false);
    expect(canGoAway("2026-12-29")).toBe(false);
  });

  it("builds the swing session up by week", () => {
    expect(sessionSegments("A", 1)).toHaveLength(6);
    expect(sessionSegments("A", 1)[1].name).toBe("12 swings");
    expect(sessionSegments("A", 5)).toHaveLength(7);
    expect(sessionSegments("A", 7)[1].name).toBe("20 swings");
    expect(sessionSegments("A", 9)[1].name).toBe("12 swings");
  });

  it("finds the segment for an elapsed time, and runs off the end when finished", () => {
    const segments = sessionSegments("B", 1); // 30 s warm-up, then 300 s
    expect(segmentAt(segments, 29.9).index).toBe(0);
    expect(segmentAt(segments, 30)).toEqual({ index: 1, into: 0 });
    expect(segmentAt(segments, 330).index).toBe(2);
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
    const log = logOf({ [dayDoc("2026-12-21")]: { "rounds.B": 4 }, [dayDoc("2026-12-23")]: { "rounds.B": 3 } });
    expect(bestRounds(log, "B")).toBe(4);
    expect(bestRounds(log, "C")).toBe(0);
  });
});
