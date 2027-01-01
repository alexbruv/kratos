import { addDaysStr, daysBetween, mondayIndexOfWeek, mondayOfWeek } from "./dates";
import { AWAY_VERSION, MEALS, OLD_AWAY_VERSION, PLANS, SESSIONS, SHOPPING, SNACKS } from "./planData";
import type { Plan, SessionId } from "./planData";
import {
  dayDoc,
  isSessionDone,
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

const planFor = (date: string): Plan => PLANS.find((plan) => date >= plan.from)!;

/** The sessions as planned, before swapping any for the no-kettlebell version. */
function plannedSessions(date: string): readonly SessionId[] {
  return planFor(date).week[mondayIndexOfWeek(date)];
}

const AWAY: Partial<Record<SessionId, SessionId>> = { ...OLD_AWAY_VERSION, ...AWAY_VERSION };

const awayField = (slot: number) => `away.${slot}`;

const isAway = (log: PlanLog, date: string, slot: number) =>
  planValue(log, dayDoc(date), awayField(slot)) === true;

export function sessionsForDate(log: PlanLog, date: string): readonly SessionId[] {
  return plannedSessions(date).map((id, slot) => (isAway(log, date, slot) && AWAY[id]) || id);
}

export function canGoAway(date: string): boolean {
  return plannedSessions(date).some((id) => AWAY[id]);
}

/** Slots still to do. Once a session is ticked, its version is history and shouldn't change. */
function openSlots(log: PlanLog, date: string): number[] {
  return plannedSessions(date)
    .map((_, slot) => slot)
    .filter((slot) => !isSessionDone(log, date, slot));
}

/** Is the day set to no-kettlebell? Goes by what's left to do, or by the whole day once it's done. */
export function isAwayDay(log: PlanLog, date: string): boolean {
  const open = openSlots(log, date);
  const slots = open.length ? open : plannedSessions(date).map((_, slot) => slot);
  return slots.length > 0 && slots.every((slot) => isAway(log, date, slot));
}

/** Fields that switch the rest of the day over, leaving finished sessions as they were done. */
export function awayFields(log: PlanLog, date: string, away: boolean): Record<string, boolean> {
  return Object.fromEntries(openSlots(log, date).map((slot) => [awayField(slot), away]));
}

export function slotName(date: string, slot: number): string {
  return planFor(date).slots[slot];
}

/** Saturday's later sessions are a bonus; everything else is the main plan. */
export function isOptionalSession(date: string, slot: number): boolean {
  return mondayIndexOfWeek(date) === 5 && slot >= planFor(date).saturdayMain;
}

export function mainSessionCount(date: string): number {
  return plannedSessions(date).filter((_, slot) => !isOptionalSession(date, slot)).length;
}

/** 1 to 4, how much of the day's plan was done. 4 is all of it, whether that was two or four. */
export function dayLevel(date: string, count: number): number {
  const planned = plannedSessions(date).length || 1;
  return Math.min(4, Math.max(1, Math.round((4 * count) / planned)));
}

/* ---------- sessions ---------- */

export const swingReps = (week: number) => (week < 3 || week === 9 ? 12 : week < 7 ? 15 : 20);
export const swingMinutes = (week: number) => (week === 5 || week === 6 ? 6 : 5);

export function describeSession(id: SessionId, week: number): string {
  const { amrap, moves, minutes } = SESSIONS[id];
  switch (id) {
    case "swing":
      return `${swingReps(week)} two-hand swings at the top of every minute for ${swingMinutes(week)} minutes, then carries, halos and dead bugs`;
    case "swingAway":
      return `40 s on, 20 s off, 3 times through: ${moves!.join(", ").toLowerCase()}`;
    case "full":
    case "fullAway":
      return `30 s on, 30 s off, 3 times through: ${moves!.join(", ").toLowerCase()}`;
    case "A":
      return `${swingReps(week)} two-hand swings at the top of every minute, for ${swingMinutes(week)} minutes`;
    case "D":
      return "3 rounds: carry or march 30 s each side, 5 halos each way, 6 dead bugs each side";
    case "E":
      return "30 s on, 30 s off for 5 rounds, alternating swings and goblet squat to press";
    case "B":
    case "C":
      return `As many rounds as you can in 5 minutes: ${amrap!.join(", ")}`;
    case "legs":
    case "upper":
    case "legsAway":
    case "upperAway":
      return `Two 4-minute blocks, as many rounds as you can: ${amrap!.join(", ")}`;
    default:
      return `${minutes}-minute AMRAP: ${amrap!.join(", ")}`;
  }
}

export interface Segment {
  seconds: number;
  name: string;
  detail?: string;
  list?: readonly string[]; // one round, for an "as many rounds as possible" block
}

const BELL_WARM_UP = "5 halos each way, then 5 hip hinges with no weight";
const LONG_BELL_WARM_UP = "5 halos each way, 10 hip hinges with no weight, then 5 slow squats";
const AWAY_WARM_UP = "10 arm circles each way, 10 hip hinges, then 5 slow squats";

function swingMinutesSegments(week: number): Segment[] {
  const minutes = swingMinutes(week);
  return Array.from({ length: minutes }, (_, i) => ({
    seconds: 60,
    name: `${swingReps(week)} swings`,
    detail: `Then rest until the next minute. Minute ${i + 1} of ${minutes}`,
  }));
}

function coreSegments([carry, halo, bug]: readonly [number, number, number], where: string): Segment[] {
  return [
    { seconds: carry, name: "Carry, left hand", detail: "Walk or march. Stay tall, shoulders level" },
    { seconds: carry, name: "Carry, right hand", detail: "Walk or march. Stay tall, shoulders level" },
    { seconds: halo, name: "Halos", detail: "Change direction halfway, bell close to your head" },
    { seconds: bug, name: "Dead bugs", detail: `Switch sides each rep, lower back pressed flat.${where}` },
  ];
}

/** Work and rest in turn, going round `moves` until `count` work periods are done. */
function intervalSegments(moves: readonly string[], count: number, work: number, rest: number): Segment[] {
  return Array.from({ length: count }, (_, i) => [
    { seconds: work, name: moves[i % moves.length], detail: `Round ${i + 1} of ${count}` },
    {
      seconds: rest,
      name: "Rest",
      detail:
        i < count - 1
          ? `Next: ${moves[(i + 1) % moves.length].toLowerCase()}`
          : "Last rest, you are done after this",
    },
  ]).flat();
}

export function sessionSegments(id: SessionId, week: number): Segment[] {
  const { amrap, moves, minutes, note } = SESSIONS[id];
  switch (id) {
    // The current plan: a minute to warm up, then one unbroken AMRAP clock.
    default:
      return [
        { seconds: 60, name: "Warm up", detail: id in AWAY_VERSION ? LONG_BELL_WARM_UP : AWAY_WARM_UP },
        { seconds: minutes! * 60, name: `${minutes}-minute AMRAP`, list: amrap, detail: note },
      ];

    // 30 December 2026 to 1 January 2027: ten minutes in all, part intervals and part AMRAP.
    case "swing":
      return [
        { seconds: 60, name: "Warm up", detail: LONG_BELL_WARM_UP },
        ...swingMinutesSegments(week),
        // Whatever the swings leave of the ten minutes: two short rounds, or one longer one.
        ...(swingMinutes(week) === 5
          ? [...coreSegments([30, 20, 40], " Round 1 of 2"), ...coreSegments([30, 20, 40], " Round 2 of 2")]
          : coreSegments([45, 30, 60], "")),
      ];
    case "swingAway":
      return [{ seconds: 60, name: "Warm up", detail: AWAY_WARM_UP }, ...intervalSegments(moves!, 9, 40, 20)];
    case "full":
      return [{ seconds: 60, name: "Warm up", detail: LONG_BELL_WARM_UP }, ...intervalSegments(moves!, 9, 30, 30)];
    case "fullAway":
      return [{ seconds: 60, name: "Warm up", detail: AWAY_WARM_UP }, ...intervalSegments(moves!, 9, 30, 30)];
    case "legs":
    case "upper":
    case "legsAway":
    case "upperAway":
      return [
        {
          seconds: 60,
          name: "Warm up",
          detail: id === "legs" || id === "upper" ? LONG_BELL_WARM_UP : AWAY_WARM_UP,
        },
        { seconds: 240, name: "Block 1 of 2", list: amrap },
        { seconds: 60, name: "Rest", detail: "Shake it out and get your breath back" },
        { seconds: 240, name: "Block 2 of 2", list: amrap },
      ];

    // The first plan's 5-minute sessions, for reopening days before the switch.
    case "A":
      return [{ seconds: 30, name: "Warm up", detail: BELL_WARM_UP }, ...swingMinutesSegments(week)];
    case "D":
      return [
        { seconds: 30, name: "Warm up", detail: BELL_WARM_UP },
        ...[1, 2, 3].flatMap((round) => coreSegments([30, 20, 35], ` Round ${round} of 3`)),
      ];
    case "E":
      return [
        { seconds: 30, name: "Warm up", detail: BELL_WARM_UP },
        ...intervalSegments(["Two-hand swings", "Goblet squat to press"], 5, 30, 30),
      ];
    case "B":
    case "C":
      return [
        { seconds: 30, name: "Warm up", detail: BELL_WARM_UP },
        { seconds: 300, name: "Keep moving", list: amrap },
      ];
  }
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
