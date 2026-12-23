export const SCREENS = ["today", "workouts", "meals", "progress", "goals", "settings"] as const;
export type Screen = (typeof SCREENS)[number];
