import { addDaysStr, daysBetween, mondayOfWeek } from "./dates";
import { AWAY_VERSION, MEALS, SESSIONS, SHOPPING, SNACKS } from "./planData";
import type { SessionId } from "./planData";
import {
  dayDoc,
  loggedDates,
  planNumber,
  planValue,
  prepDoc,
  SETTINGS_DOC,
} from "./planLog";
import type { PlanLog } from "./planLog";

/* ---------- targets and plan week ---------- */

export interface PlanSettings {
  start: string; // always a Monday
  startWeight: number; // 0 until filled in
  goalWeight: number; // 0 until filled in
  kj: number;
  protein: number;
}

const DEFAULT_KJ = 9600;
const DEFAULT_PROTEIN = 160;

export function planSettings(log: PlanLog, today: string): PlanSettings {
  const start = planValue(log, SETTINGS_DOC, "start");
  return {
    start: mondayOfWeek(
      typeof start === "string" && /^\d{4}-\d{2}-\d{2}$/.test(start) ? start : (loggedDates(log)[0] ?? today),
    ),
    startWeight: planNumber(log, SETTINGS_DOC, "startWeight"),
    goalWeight: planNumber(log, SETTINGS_DOC, "goalWeight"),
    kj: planNumber(log, SETTINGS_DOC, "kj") || DEFAULT_KJ,
    protein: planNumber(log, SETTINGS_DOC, "protein") || DEFAULT_PROTEIN,
  };
}

/** 1-based plan week. Days before the start still read as week 1. */
export function planWeek(start: string, date: string): number {
  return Math.max(1, Math.floor(daysBetween(start, date) / 7) + 1);
}

/* ---------- sessions ---------- */

export function describeSession(id: SessionId): string {
  const { amrap, minutes } = SESSIONS[id];
  return `${minutes}-minute AMRAP: ${amrap.join(", ")}`;
}

export interface Segment {
  seconds: number;
  name: string;
  detail?: string;
  list?: readonly string[]; // one round, for an "as many rounds as possible" block
}

const BELL_WARM_UP = "5 halos each way, 10 hip hinges with no weight, then 5 slow squats";
const AWAY_WARM_UP = "10 arm circles each way, 10 hip hinges, then 5 slow squats";

/** A minute to warm up, then one unbroken AMRAP clock. */
export function sessionSegments(id: SessionId): Segment[] {
  const { amrap, minutes, note } = SESSIONS[id];
  return [
    { seconds: 60, name: "Warm up", detail: id in AWAY_VERSION ? BELL_WARM_UP : AWAY_WARM_UP },
    { seconds: minutes * 60, name: `${minutes}-minute AMRAP`, list: amrap, detail: note },
  ];
}

/** Which segment `elapsed` seconds lands in, and how far into it. Past the end: index === length. */
export function segmentAt(segments: readonly Segment[], elapsed: number): { index: number; into: number } {
  let index = 0;
  let into = elapsed;
  while (index < segments.length && into >= segments[index].seconds) {
    into -= segments[index].seconds;
    index++;
  }
  return { index, into };
}

/* ---------- food ---------- */

export interface ExtraFood {
  id: string;
  n: string;
  kj: number;
  p: number;
}

/** User-added entries live one per field ("extra.<id>") so two devices can both add one. */
function listFields<T>(log: PlanLog, docId: string, prefix: string, read: (id: string, v: Record<string, unknown>) => T): T[] {
  return Object.entries(log[docId] ?? {})
    .filter(([name, [value]]) => name.startsWith(prefix) && typeof value === "object" && value !== null)
    .map(([name, [value]]) => read(name.slice(prefix.length), value as Record<string, unknown>));
}

const finite = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);

export function extraFoods(log: PlanLog, date: string): ExtraFood[] {
  return listFields(log, dayDoc(date), "extra.", (id, v) => ({
    id,
    n: String(v.n ?? ""),
    kj: finite(v.kj),
    p: finite(v.p),
  })).sort((a, b) => a.id.localeCompare(b.id));
}

export function isMealEaten(log: PlanLog, date: string, meal: string): boolean {
  return planValue(log, dayDoc(date), `food.${meal}`) === true;
}

export const snackField = (index: number) => `food.s${index}`;

export function foodTotals(log: PlanLog, date: string): { kj: number; protein: number } {
  let kj = 0;
  let protein = 0;
  for (const meal of MEALS) {
    if (isMealEaten(log, date, meal.id)) {
      kj += meal.kj;
      protein += meal.protein;
    }
  }
  SNACKS.forEach(([, snackKj, snackProtein], i) => {
    const count = planNumber(log, dayDoc(date), snackField(i));
    kj += count * snackKj;
    protein += count * snackProtein;
  });
  for (const e of extraFoods(log, date)) {
    kj += e.kj;
    protein += e.p;
  }
  return { kj, protein };
}

/* ---------- weekly prep ---------- */

export interface OwnItem {
  id: string;
  n: string;
  on: boolean;
}

export function ownItems(log: PlanLog, monday: string): OwnItem[] {
  return listFields(log, prepDoc(monday), "own.", (id, v) => ({
    id,
    n: String(v.n ?? ""),
    on: v.on === true,
  })).sort((a, b) => a.id.localeCompare(b.id));
}

export const shopField = (aisle: number, item: number) => `shop.${aisle}-${item}`;

export function shoppingProgress(log: PlanLog, monday: string): { got: number; total: number } {
  const own = ownItems(log, monday);
  let total = own.length;
  let got = own.filter((o) => o.on).length;
  SHOPPING.forEach(([, items], x) =>
    items.forEach((item, y) => {
      if (!item) return;
      total++;
      if (planValue(log, prepDoc(monday), shopField(x, y)) === true) got++;
    }),
  );
  return { got, total };
}

/** Of the ten prepped meals (lunch and dinner, Monday to Friday), how many are gone. */
export function preppedMealsEaten(log: PlanLog, monday: string): number {
  let eaten = 0;
  for (let i = 0; i < 5; i++) {
    for (const meal of MEALS) if (isMealEaten(log, addDaysStr(monday, i), meal.id)) eaten++;
  }
  return eaten;
}

/* ---------- weight ---------- */

export function weekAverageWeight(log: PlanLog, monday: string): { count: number; average: number } {
  const values = Array.from({ length: 7 }, (_, i) => planNumber(log, dayDoc(addDaysStr(monday, i)), "kg")).filter(Boolean);
  return {
    count: values.length,
    average: values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0,
  };
}

/** Average of the most recent week with a weigh-in, or undefined before the first one. */
export function latestWeight(log: PlanLog): number | undefined {
  const last = loggedDates(log).filter((d) => planNumber(log, dayDoc(d), "kg")).at(-1);
  return last ? weekAverageWeight(log, mondayOfWeek(last)).average : undefined;
}

export function weightAdvice(log: PlanLog, today: string): string {
  const monday = mondayOfWeek(today);
  const now = weekAverageWeight(log, monday);
  const last = weekAverageWeight(log, addDaysStr(monday, -7));
  const before = weekAverageWeight(log, addDaysStr(monday, -14));
  if (now.count < 2 || last.count < 2) {
    return "Weigh in at least twice a week for two weeks and this will tell you whether to change anything.";
  }
  const lost = last.average - now.average;
  if (lost > 1) {
    return `Down ${lost.toFixed(1)} kg on last week, which is faster than planned. If that keeps up or your strength drops, add a snack of about 850 kJ.`;
  }
  if (lost >= 0.4) return `Down ${lost.toFixed(1)} kg on last week. Right on track, keep going.`;
  if (before.count > 1 && before.average - now.average < 0.2) {
    return "No real change in two weeks. Cut about 600–850 kJ a day, or push your steps towards 8,000–10,000.";
  }
  return "A slow week. One week does not mean much, so give it another before changing anything.";
}

export function bestRounds(log: PlanLog, session: SessionId): number {
  return Math.max(0, ...loggedDates(log).map((d) => planNumber(log, dayDoc(d), `rounds.${session}`)));
}
