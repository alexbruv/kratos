import { describe, expect, it } from "vitest";
import { isValidReminderTime, localTimeAndDate, shouldSendPushReminder } from "../reminders";

describe("isValidReminderTime", () => {
  it("accepts zero-padded HH:mm within range", () => {
    expect(isValidReminderTime("00:00")).toBe(true);
    expect(isValidReminderTime("09:30")).toBe(true);
    expect(isValidReminderTime("23:59")).toBe(true);
  });

  it("rejects malformed or out-of-range values", () => {
    expect(isValidReminderTime("24:00")).toBe(false);
    expect(isValidReminderTime("9:30")).toBe(false);
    expect(isValidReminderTime("20:60")).toBe(false);
    expect(isValidReminderTime("")).toBe(false);
    expect(isValidReminderTime("not a time")).toBe(false);
  });
});

describe("localTimeAndDate", () => {
  it("converts a UTC instant into a time zone behind UTC", () => {
    // 2026-09-09T23:30:00Z is 2026-09-09 19:30 in New York (UTC-4 in September, DST).
    expect(localTimeAndDate(new Date("2026-09-09T23:30:00Z"), "America/New_York")).toEqual({
      date: "2026-09-09",
      time: "19:30",
    });
  });

  it("rolls the date over for a time zone ahead of UTC", () => {
    // 2026-09-09T23:30:00Z is 2026-09-10 08:30 in Tokyo (UTC+9) — a different calendar date.
    expect(localTimeAndDate(new Date("2026-09-09T23:30:00Z"), "Asia/Tokyo")).toEqual({
      date: "2026-09-10",
      time: "08:30",
    });
  });

  it("zero-pads midnight to 00:00 rather than 24:00", () => {
    expect(localTimeAndDate(new Date("2026-09-09T00:00:00Z"), "UTC")).toEqual({
      date: "2026-09-09",
      time: "00:00",
    });
  });
});

function base(): Parameters<typeof shouldSendPushReminder>[0] {
  return {
    nowTime: "20:05",
    reminderTime: "20:00",
    today: "2026-09-09",
    isTodayDone: false,
    lastSentDate: undefined,
  };
}

describe("shouldSendPushReminder", () => {
  it("sends once all conditions line up", () => {
    expect(shouldSendPushReminder(base())).toBe(true);
  });

  it("does not send once today is already checked in", () => {
    expect(shouldSendPushReminder({ ...base(), isTodayDone: true })).toBe(false);
  });

  it("does not send before the configured time", () => {
    expect(shouldSendPushReminder({ ...base(), nowTime: "19:59" })).toBe(false);
  });

  it("sends exactly at the configured time, not just after it", () => {
    expect(shouldSendPushReminder({ ...base(), nowTime: "20:00" })).toBe(true);
  });

  it("does not send twice on the same day", () => {
    expect(shouldSendPushReminder({ ...base(), lastSentDate: "2026-09-09" })).toBe(false);
  });

  it("sends again on a new day even if it sent yesterday", () => {
    expect(shouldSendPushReminder({ ...base(), lastSentDate: "2026-09-08" })).toBe(true);
  });
});
