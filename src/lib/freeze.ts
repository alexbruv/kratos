import { addDaysStr, weekIdForDate, mondayOfWeek, sundayOfWeek } from "./dates";
import { FREEZE_BANK_CAP, PERFECT_WEEK_CHECKINS_REQUIRED, STARTING_FREEZE_BANK } from "./types";

export interface FreezeState {
  freezeBank: number;
  freezeUsedDates: string[];
  lastEvaluatedWeek?: string;
}

/**
 * Fully deterministic given (checkIn history, today): starts from a full bank, then walks every
 * day from the first check-in's week through today, applying freezes to missed past days
 * (earliest first, never today) and awarding a freeze on each completed perfect week
 * (requiredCheckIns real check-ins out of 7, no freeze spent that week) — including the current
 * week the moment its Sunday is checked in, without waiting for the calendar boundary to
 * actually pass. Evaluation always happens at the Sunday boundary (not the moment the threshold
 * is first reached mid-week) so a freeze awarded for hitting the target can't be immediately
 * spent again on that same week's own remaining rest days. Recomputing from scratch on every
 * load — rather than mutating persisted counters incrementally — is what makes a perfect week
 * impossible to double-count across reloads.
 */
export function reconcileFreezeState(
  checkInDates: ReadonlySet<string>,
  today: string,
  cap: number = FREEZE_BANK_CAP,
  requiredCheckIns: number = PERFECT_WEEK_CHECKINS_REQUIRED,
): FreezeState {
  if (checkInDates.size === 0) {
    return { freezeBank: Math.min(cap, STARTING_FREEZE_BANK), freezeUsedDates: [], lastEvaluatedWeek: undefined };
  }

  let earliest = today;
  for (const d of checkInDates) {
    if (d < earliest) earliest = d;
  }

  let bank = Math.min(cap, STARTING_FREEZE_BANK);
  const usedDates: string[] = [];
  let lastEvaluatedWeek: string | undefined;
  let weekUsedFreeze = false;
  let weekCheckInCount = 0;

  let d = mondayOfWeek(earliest);
  while (d <= today) {
    if (checkInDates.has(d)) {
      weekCheckInCount++;
    } else if (d !== today && bank > 0) {
      bank--;
      usedDates.push(d);
      weekUsedFreeze = true;
    }

    if (d === sundayOfWeek(d)) {
      lastEvaluatedWeek = weekIdForDate(d);
      if (weekCheckInCount >= requiredCheckIns && !weekUsedFreeze) {
        bank = Math.min(cap, bank + 1);
      }
      weekUsedFreeze = false;
      weekCheckInCount = 0;
    }

    d = addDaysStr(d, 1);
  }

  return { freezeBank: bank, freezeUsedDates: usedDates, lastEvaluatedWeek };
}
