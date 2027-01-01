/**
 * Everything logged against the plan: workouts, food, steps, weight, shopping ticks, targets.
 *
 * Stored as documents ("day-2026-12-23", "prep-<Monday>", "settings") of flat fields, each
 * carrying the time it was last changed. Merging two devices is then "newest change to each
 * field wins", so ticking a workout on the phone and logging lunch on the PC on the same day
 * both survive, and un-ticking something stays un-ticked.
 */
export type PlanField = readonly [value: unknown, updatedAt: number];
export type PlanDoc = Record<string, PlanField>;
export type PlanLog = Record<string, PlanDoc>;

export const SETTINGS_DOC = "settings";
export const dayDoc = (date: string) => `day-${date}`;
export const prepDoc = (monday: string) => `prep-${monday}`;

/**
 * Any of these being true means a workout was done that day. Today's tick writes the first; the
 * rest were written when a day had several sessions, or by "Did a different workout".
 */
const WORKOUT_FIELDS = ["done.0", "done.1", "done.2", "done.3", "other"] as const;

const DAY_DOC_PATTERN = /^day-(\d{4}-\d{2}-\d{2})$/;

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Drops anything that isn't a well-formed field, so a hand-edited backup can't break rendering. */
export function normalizePlan(raw: unknown): PlanLog {
  if (!isRecord(raw)) return {};
  const out: PlanLog = {};
  for (const [docId, doc] of Object.entries(raw)) {
    if (!isRecord(doc)) continue;
    const fields: PlanDoc = {};
    for (const [name, field] of Object.entries(doc)) {
      if (Array.isArray(field) && field.length === 2 && typeof field[1] === "number") {
        fields[name] = [field[0], field[1]];
      }
    }
    out[docId] = fields;
  }
  return out;
}

export function planValue(log: PlanLog, docId: string, field: string): unknown {
  return log[docId]?.[field]?.[0];
}

/** Finite number or 0, for fields that may be missing, cleared (null) or imported as text. */
export function planNumber(log: PlanLog, docId: string, field: string): number {
  const n = Number(planValue(log, docId, field) ?? 0);
  return Number.isFinite(n) ? n : 0;
}

/** Clearing a field writes null rather than removing it, so the clear itself can win a merge. */
export function setPlanFields(
  log: PlanLog,
  docId: string,
  values: Record<string, unknown>,
  now: number = Date.now(),
): PlanLog {
  const doc: PlanDoc = { ...log[docId] };
  for (const [name, value] of Object.entries(values)) {
    // Never older than what it replaces, even if this device's clock runs behind the other's.
    const previous = doc[name]?.[1] ?? 0;
    doc[name] = [value ?? null, Math.max(now, previous + 1)];
  }
  return { ...log, [docId]: doc };
}

function newerField(a: PlanField, b: PlanField): PlanField {
  if (a[1] !== b[1]) return a[1] > b[1] ? a : b;
  // Same instant on both sides: any choice works as long as both devices make the same one.
  return JSON.stringify(a[0]) >= JSON.stringify(b[0]) ? a : b;
}

export function mergePlans(a: PlanLog, b: PlanLog): PlanLog {
  const out: PlanLog = { ...a };
  for (const [docId, doc] of Object.entries(b)) {
    const merged: PlanDoc = { ...out[docId] };
    for (const [name, field] of Object.entries(doc)) {
      merged[name] = merged[name] ? newerField(merged[name], field) : field;
    }
    out[docId] = merged;
  }
  return out;
}

export function plansEqual(a: PlanLog, b: PlanLog): boolean {
  if (a === b) return true;
  const docIds = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const docId of docIds) {
    const x = a[docId] ?? {};
    const y = b[docId] ?? {};
    const names = new Set([...Object.keys(x), ...Object.keys(y)]);
    for (const name of names) {
      if (x[name]?.[1] !== y[name]?.[1]) return false;
      if (JSON.stringify(x[name]?.[0]) !== JSON.stringify(y[name]?.[0])) return false;
    }
  }
  return true;
}

/** Every date with a day document, oldest first. */
export function loggedDates(log: PlanLog): string[] {
  return Object.keys(log)
    .map((id) => DAY_DOC_PATTERN.exec(id)?.[1])
    .filter((d): d is string => d !== undefined)
    .sort();
}

export function isWorkoutDone(log: PlanLog, date: string): boolean {
  return WORKOUT_FIELDS.some((field) => planValue(log, dayDoc(date), field) === true);
}

/** What to write to tick or un-tick the day. Un-ticking clears every way it could have been ticked. */
export function workoutFields(log: PlanLog, date: string, done: boolean): Record<string, boolean> {
  if (done) return { [WORKOUT_FIELDS[0]]: true };
  const ticked = WORKOUT_FIELDS.filter((field) => planValue(log, dayDoc(date), field) === true);
  return Object.fromEntries(ticked.map((field) => [field, false]));
}

/** Steps used to be typed in as a number. Those days count if they reached the old bar's full mark. */
const OLD_STEPS_GOAL = 8000;

export function isStepsGoalHit(log: PlanLog, date: string): boolean {
  return planValue(log, dayDoc(date), "steps") === true || planNumber(log, dayDoc(date), "steps") >= OLD_STEPS_GOAL;
}

/**
 * The days that count for the streak: any day with a workout ticked, and every check-in from before the plan existed. Shared with the reminder
 * function, so the app and the server can't disagree about whether today is done.
 */
export function trainedDates(state: { checkIns?: { date: string }[]; plan?: unknown }): Set<string> {
  const plan = normalizePlan(state.plan);
  const dates = new Set((state.checkIns ?? []).map((c) => c.date));
  for (const date of loggedDates(plan)) {
    if (isWorkoutDone(plan, date)) dates.add(date);
  }
  return dates;
}
