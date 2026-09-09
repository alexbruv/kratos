const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;
const LAST_NOTIFIED_KEY = "kratos:last-reminder-date";

export const DEFAULT_REMINDER_TIME = "20:00";

/** Device-local dedup guard, kept out of synced AppState — it's meaningless across devices
 * anyway, since notification permission itself is per-browser. */
export function getLastNotifiedDate(): string | undefined {
  try {
    return localStorage.getItem(LAST_NOTIFIED_KEY) ?? undefined;
  } catch {
    return undefined;
  }
}

export function setLastNotifiedDate(date: string): void {
  try {
    localStorage.setItem(LAST_NOTIFIED_KEY, date);
  } catch {
    // ignore — worst case, the reminder can fire again today
  }
}

export function isValidReminderTime(value: string): boolean {
  return TIME_PATTERN.test(value);
}

/** "HH:mm" formatted from a Date's local time, for comparing against the stored reminder time. */
export function currentTimeStr(now: Date = new Date()): string {
  return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
}

/**
 * Whether it's time to nudge the user: reminders are on, permission was actually granted, the
 * local clock has reached the configured time, today isn't checked in yet, and we haven't
 * already fired one today (a plain string compare works for "HH:mm" — same-width, zero-padded).
 */
export function shouldFireReminder(params: {
  reminderEnabled: boolean;
  notificationPermission: NotificationPermission | "unsupported";
  reminderTime: string;
  nowTime: string;
  isTodayDone: boolean;
  today: string;
  lastNotifiedDate: string | undefined;
}): boolean {
  const {
    reminderEnabled,
    notificationPermission,
    reminderTime,
    nowTime,
    isTodayDone,
    today,
    lastNotifiedDate,
  } = params;
  return (
    reminderEnabled &&
    notificationPermission === "granted" &&
    !isTodayDone &&
    nowTime >= reminderTime &&
    lastNotifiedDate !== today
  );
}
