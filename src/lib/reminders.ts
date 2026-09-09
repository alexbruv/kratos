const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

export const DEFAULT_REMINDER_TIME = "20:00";

export function isValidReminderTime(value: string): boolean {
  return TIME_PATTERN.test(value);
}

/** A subscription's local "HH:mm" and "YYYY-MM-DD" for a given instant, per its own IANA time
 * zone — the scheduled sender runs in the function's host time zone (UTC on Netlify), so every
 * comparison against a person's chosen reminder time has to go through this first. */
export function localTimeAndDate(now: Date, timeZone: string): { time: string; date: string } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    time: `${get("hour")}:${get("minute")}`,
  };
}

/**
 * Whether a subscription is due a push right now: its local clock has reached the configured
 * time, today isn't checked in yet, and it hasn't already been sent one today (a plain string
 * compare works for both "HH:mm" and "YYYY-MM-DD" — fixed-width, zero-padded, lexical order
 * matches chronological order).
 */
export function shouldSendPushReminder(params: {
  nowTime: string;
  reminderTime: string;
  today: string;
  isTodayDone: boolean;
  lastSentDate: string | undefined;
}): boolean {
  const { nowTime, reminderTime, today, isTodayDone, lastSentDate } = params;
  return !isTodayDone && nowTime >= reminderTime && lastSentDate !== today;
}
