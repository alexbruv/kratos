import { addDaysStr, isBeforeDay } from "./dates";

export type DayState = "done" | "frozen" | "gimme" | "missed" | "empty";

/** A day counts toward the streak if it has a real check-in, a regular freeze, or a free gimme
 * day — the two protection kinds are interchangeable for streak-continuity purposes; only
 * `getDayState` (for History's visual distinction) needs to tell them apart. */
export function isProtectedDay(
  date: string,
  checkInDates: ReadonlySet<string>,
  protectedDates: ReadonlySet<string>,
): boolean {
  return checkInDates.has(date) || protectedDates.has(date);
}

/**
 * A day's visual/state classification for the history grid.
 * "empty" covers both future days and today-before-it's-marked, since today
 * only resolves to done/missed once the day has actually passed.
 */
export function getDayState(
  date: string,
  checkInDates: ReadonlySet<string>,
  freezeUsedDates: ReadonlySet<string>,
  gimmeUsedDates: ReadonlySet<string>,
  today: string,
): DayState {
  if (date >= today) {
    return checkInDates.has(date) ? "done" : "empty";
  }
  if (checkInDates.has(date)) return "done";
  if (freezeUsedDates.has(date)) return "frozen";
  if (gimmeUsedDates.has(date)) return "gimme";
  return "missed";
}

/**
 * Consecutive protected days ending today or yesterday. Today pending (not
 * yet checked in) doesn't zero the streak until the day actually passes.
 */
export function currentStreak(
  checkInDates: ReadonlySet<string>,
  protectedDates: ReadonlySet<string>,
  today: string,
): number {
  const yesterday = addDaysStr(today, -1);
  let cursor = isProtectedDay(today, checkInDates, protectedDates) ? today : yesterday;
  let count = 0;
  while (isProtectedDay(cursor, checkInDates, protectedDates)) {
    count++;
    cursor = addDaysStr(cursor, -1);
  }
  return count;
}

/** Longest run of consecutive protected days anywhere in history, up to and including today. */
export function longestStreak(
  checkInDates: ReadonlySet<string>,
  protectedDates: ReadonlySet<string>,
  today: string,
): number {
  const allDates = [...checkInDates, ...protectedDates];
  if (allDates.length === 0) return 0;

  let earliest = allDates[0];
  for (const d of allDates) {
    if (isBeforeDay(d, earliest)) earliest = d;
  }

  let longest = 0;
  let running = 0;
  let cursor = earliest;
  while (cursor <= today) {
    if (isProtectedDay(cursor, checkInDates, protectedDates)) {
      running++;
      longest = Math.max(longest, running);
    } else {
      running = 0;
    }
    cursor = addDaysStr(cursor, 1);
  }
  return longest;
}

export function totalDaysLogged(checkInDates: ReadonlySet<string>): number {
  return checkInDates.size;
}
