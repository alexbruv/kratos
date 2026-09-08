import { addDaysStr, weekIdForDate, sundayOfWeek } from "./dates";
import { FREEZE_BANK_CAP, PERFECT_WEEK_CHECKINS_REQUIRED, STARTING_FREEZE_BANK } from "./types";

export interface FreezeState {
  freezeBank: number;
  freezeUsedDates: string[]; // regular-freeze-covered dates only — costs a bank slot
  gimmeUsedDates: string[]; // free-rest-day-covered dates only — never costs anything
  lastEvaluatedWeek?: string;
}

/** Every week comes with this many free "gimme" rest days — missing them costs nothing out of
 * the regular freeze bank and doesn't disqualify that week from earning one. Only a miss beyond
 * this many in the same week draws from the bank. */
export const GIMME_DAYS_PER_WEEK = 2;

/**
 * Fully deterministic given (checkIn history, today): starts from a full bank, then walks every
 * day from the user's actual first check-in (never earlier — a day before the app was ever used
 * is neither a gimme nor a real miss) through today. Each week, the first GIMME_DAYS_PER_WEEK
 * missed days are free; only a miss beyond that draws from the regular bank (earliest first,
 * never today). A week that reaches requiredCheckIns real check-ins — which, by construction,
 * means it never touched more than the gimme allowance — earns +1 to the bank at that week's
 * Sunday boundary, without waiting for the calendar to actually turn over if Sunday is itself
 * the day being evaluated. Recomputing from scratch on every load — rather than mutating
 * persisted counters incrementally — is what makes a perfect week impossible to double-count
 * across reloads.
 */
export function reconcileFreezeState(
  checkInDates: ReadonlySet<string>,
  today: string,
  cap: number = FREEZE_BANK_CAP,
  requiredCheckIns: number = PERFECT_WEEK_CHECKINS_REQUIRED,
): FreezeState {
  if (checkInDates.size === 0) {
    return {
      freezeBank: Math.min(cap, STARTING_FREEZE_BANK),
      freezeUsedDates: [],
      gimmeUsedDates: [],
      lastEvaluatedWeek: undefined,
    };
  }

  let earliest = today;
  for (const d of checkInDates) {
    if (d < earliest) earliest = d;
  }

  let bank = Math.min(cap, STARTING_FREEZE_BANK);
  const freezeUsedDates: string[] = [];
  const gimmeUsedDates: string[] = [];
  let lastEvaluatedWeek: string | undefined;
  let weekMissCount = 0;
  let weekCheckInCount = 0;

  // Starts at the real first check-in, not that week's Monday — days before the app was ever
  // used are neither a gimme nor a genuine miss, so they must never spend a starting freeze.
  let d = earliest;
  while (d <= today) {
    if (checkInDates.has(d)) {
      weekCheckInCount++;
    } else if (d !== today) {
      weekMissCount++;
      if (weekMissCount <= GIMME_DAYS_PER_WEEK) {
        gimmeUsedDates.push(d); // free gimme day — no bank cost
      } else if (bank > 0) {
        bank--;
        freezeUsedDates.push(d); // regular freeze
      }
    }

    if (d === sundayOfWeek(d)) {
      lastEvaluatedWeek = weekIdForDate(d);
      // Hitting the required real check-ins is only possible with <= GIMME_DAYS_PER_WEEK misses
      // that week, so this can never coincide with a regular freeze having been spent.
      if (weekCheckInCount >= requiredCheckIns) {
        bank = Math.min(cap, bank + 1);
      }
      weekMissCount = 0;
      weekCheckInCount = 0;
    }

    d = addDaysStr(d, 1);
  }

  return { freezeBank: bank, freezeUsedDates, gimmeUsedDates, lastEvaluatedWeek };
}
