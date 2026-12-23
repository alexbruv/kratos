import type { PlanLog } from "./planLog";

export interface CheckIn {
  date: string; // "YYYY-MM-DD", local calendar date, one entry max per date
}

/** A workout beyond the day's one streak-counting check-in — doesn't affect the streak. */
export interface ExtraWorkout {
  id: string; // unique per entry — unlike CheckIn, several can share the same date
  date: string; // "YYYY-MM-DD", local calendar date
}

export type MilestoneSource = "builtin" | "custom";

/** What a milestone's `days` threshold is measured against. Defaults to "streak" when absent,
 * so existing data/built-ins (predating "extraWorkouts") keep behaving exactly as before. */
export type MilestoneMetric = "streak" | "extraWorkouts";

export interface Milestone {
  id: string; // "d7", "d100", or a generated id for custom ones
  days: number; // threshold — streak length, or extra-workout count, depending on `metric`
  label: string; // "WEEK ONE", "CENTURY", or the user's own title
  note?: string; // optional detail, mainly used by custom rewards
  source: MilestoneSource;
  metric?: MilestoneMetric; // undefined == "streak"
  badgeIcon?: string; // ref to a preset icon; omitted for custom (use placeholder style)
  unlockedAt?: string; // ISO timestamp, set once achieved — never re-triggers
  updatedAt?: string; // ISO timestamp of the last edit — lets multi-device sync pick the newer edit
}

export interface AppState {
  checkIns: CheckIn[]; // days marked done before the plan existed — new ones are derived from `plan`
  extraWorkouts: ExtraWorkout[]; // bonus workouts logged beyond the day's planned sessions
  deletedExtraWorkoutIds: string[]; // tombstones, so an undone entry can't come back from a sync
  milestones: Milestone[]; // built-in (seeded once) + custom, merged
  deletedMilestoneIds: string[]; // tombstones — deletion is permanent and wins over any sync
  plan: PlanLog; // sessions, food, steps, weight and prep ticks — see planLog.ts
  freezeBank: number; // available *regular* freezes, capped (default max FREEZE_BANK_CAP)
  freezeUsedDates: string[]; // dates protected by a regular freeze — costs a bank slot
  gimmeUsedDates: string[]; // dates protected by a free weekly "gimme" day — costs nothing
  // (see GIMME_DAYS_PER_WEEK in freeze.ts). Both count identically toward streak continuity but
  // render as distinct History states.
  lastEvaluatedWeek?: string; // ISO week id, prevents double-awarding a perfect week
  theme?: "light" | "dark";
  // Reminder prefs are per-device (notification permission is granted per-browser) — kept local,
  // never overwritten by a sync merge, same treatment as theme.
  reminderEnabled?: boolean;
  reminderTime?: string; // "HH:mm", local time
}

export const FREEZE_BANK_CAP = 2;

/** Everyone starts with a full bank — a fresh install (or any week before there's history to
 * evaluate) begins here rather than at 0. */
export const STARTING_FREEZE_BANK = 2;

/** A "perfect" week only needs this many real check-ins out of the 7, not all of them. Working
 * out this many days is what earns a regular freeze at that week's end. */
export const PERFECT_WEEK_CHECKINS_REQUIRED = 5;

export const STATE_STORAGE_KEY = "kratos:v1";
