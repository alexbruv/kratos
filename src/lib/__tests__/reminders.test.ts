import { describe, expect, it } from "vitest";
import { isValidReminderTime, shouldFireReminder } from "../reminders";

function base(): Parameters<typeof shouldFireReminder>[0] {
  return {
    reminderEnabled: true,
    notificationPermission: "granted",
    reminderTime: "20:00",
    nowTime: "20:05",
    isTodayDone: false,
    today: "2026-09-09",
    lastNotifiedDate: undefined,
  };
}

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

describe("shouldFireReminder", () => {
  it("fires once all conditions line up", () => {
    expect(shouldFireReminder(base())).toBe(true);
  });

  it("does not fire when reminders are disabled", () => {
    expect(shouldFireReminder({ ...base(), reminderEnabled: false })).toBe(false);
  });

  it("does not fire without granted browser permission", () => {
    expect(shouldFireReminder({ ...base(), notificationPermission: "default" })).toBe(false);
    expect(shouldFireReminder({ ...base(), notificationPermission: "denied" })).toBe(false);
    expect(shouldFireReminder({ ...base(), notificationPermission: "unsupported" })).toBe(false);
  });

  it("does not fire once today is already checked in", () => {
    expect(shouldFireReminder({ ...base(), isTodayDone: true })).toBe(false);
  });

  it("does not fire before the configured time", () => {
    expect(shouldFireReminder({ ...base(), nowTime: "19:59" })).toBe(false);
  });

  it("fires exactly at the configured time, not just after it", () => {
    expect(shouldFireReminder({ ...base(), nowTime: "20:00" })).toBe(true);
  });

  it("does not fire twice on the same day", () => {
    expect(shouldFireReminder({ ...base(), lastNotifiedDate: "2026-09-09" })).toBe(false);
  });

  it("fires again on a new day even if it fired yesterday", () => {
    expect(shouldFireReminder({ ...base(), lastNotifiedDate: "2026-09-08" })).toBe(true);
  });
});
