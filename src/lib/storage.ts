import type { AppState } from "./types";
import { STATE_STORAGE_KEY } from "./types";
import { seedBuiltinMilestones } from "./milestones";
import { normalizePlan } from "./planLog";
import { DEFAULT_REMINDER_TIME } from "./reminders";

export function createInitialState(): AppState {
  return {
    checkIns: [],
    extraWorkouts: [],
    deletedExtraWorkoutIds: [],
    milestones: seedBuiltinMilestones(),
    deletedMilestoneIds: [],
    plan: {},
    freezeBank: 0,
    freezeUsedDates: [],
    gimmeUsedDates: [],
    lastEvaluatedWeek: undefined,
    theme: "light",
    reminderEnabled: false,
    reminderTime: DEFAULT_REMINDER_TIME,
  };
}

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STATE_STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<AppState>;

    const deletedIds = new Set(parsed.deletedMilestoneIds ?? []);
    const existing = parsed.milestones ?? [];
    const existingIds = new Set(existing.map((m) => m.id));
    // Only fills in a builtin that's neither already present nor deliberately deleted — so the
    // ladder growing in a future release doesn't resurrect something the user removed.
    const missingBuiltins = seedBuiltinMilestones().filter(
      (m) => !existingIds.has(m.id) && !deletedIds.has(m.id),
    );

    return {
      ...createInitialState(),
      ...parsed,
      milestones: [...existing, ...missingBuiltins],
      deletedMilestoneIds: parsed.deletedMilestoneIds ?? [],
      deletedExtraWorkoutIds: parsed.deletedExtraWorkoutIds ?? [],
      plan: normalizePlan(parsed.plan),
    };
  } catch {
    return createInitialState();
  }
}

export function saveState(state: AppState): void {
  try {
    localStorage.setItem(STATE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // localStorage unavailable (private mode, quota) — app still works for the session.
  }
}
