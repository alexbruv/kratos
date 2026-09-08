import { describe, expect, it } from "vitest";
import { addDaysStr } from "../dates";
import { reconcileFreezeState } from "../freeze";
import { FREEZE_BANK_CAP, STARTING_FREEZE_BANK } from "../types";

function fullWeek(monday: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDaysStr(monday, i));
}

/** A week with exactly `count` real check-ins (earliest weekdays first), the rest missed. */
function partialWeek(monday: string, count: number): string[] {
  return fullWeek(monday).slice(0, count);
}

describe("reconcileFreezeState — starting bank", () => {
  it("starts a brand-new user (no history at all) with the default starting bank", () => {
    const result = reconcileFreezeState(new Set(), "2026-08-28");
    expect(result).toEqual({
      freezeBank: STARTING_FREEZE_BANK,
      freezeUsedDates: [],
      lastEvaluatedWeek: undefined,
    });
  });

  it("clamps the starting bank to a lower cap, for a brand-new user and one with history alike", () => {
    expect(reconcileFreezeState(new Set(), "2026-08-28", 1).freezeBank).toBe(1);
    // Week entirely missed except today — starting bank still clamps to the cap before any spend.
    const result = reconcileFreezeState(new Set(["2026-08-24"]), "2026-08-24", 1);
    expect(result.freezeBank).toBe(1);
  });
});

describe("reconcileFreezeState — perfect week now requires 5/7, not 7/7", () => {
  // Week 0 immediately drains the starting bank on its own first missed day, so by week 1 the
  // bank is a clean 0 and the week-1 assertions are testing earning in isolation from spending.
  const drainedStartWeek = ["2026-08-17"]; // Monday only checked in; rest of the week missed

  it("awards +1 at exactly 5/7 real check-ins with zero freezes spent that week", () => {
    const week1 = partialWeek("2026-08-24", 5); // Mon-Fri done, Sat/Sun missed
    const checkIns = new Set([...drainedStartWeek, ...week1]);
    const result = reconcileFreezeState(checkIns, "2026-08-30", 1); // that Sunday
    expect(result.freezeBank).toBe(1);
  });

  it("does not award a freeze at only 4/7 real check-ins, even with zero freezes spent", () => {
    const week1 = partialWeek("2026-08-24", 4); // Mon-Thu done, Fri/Sat/Sun missed
    const checkIns = new Set([...drainedStartWeek, ...week1]);
    const result = reconcileFreezeState(checkIns, "2026-08-30", 1);
    expect(result.freezeBank).toBe(0);
  });

  it("doesn't award early just because the 5th check-in happens to land before Sunday — evaluation waits for the week to fully resolve, so an already-banked freeze can't be immediately eaten by that same week's own remaining rest days", () => {
    const week1 = partialWeek("2026-08-24", 5); // 5th check-in lands Friday
    const checkIns = new Set([...drainedStartWeek, ...week1]);
    const onFriday = reconcileFreezeState(checkIns, "2026-08-28", 1);
    expect(onFriday.freezeBank).toBe(0); // not awarded yet — Sat/Sun haven't resolved
    const onSunday = reconcileFreezeState(checkIns, "2026-08-30", 1);
    expect(onSunday.freezeBank).toBe(1); // awarded once the week is fully in
  });

  it("does not award a freeze for an incomplete week still in progress", () => {
    const checkIns = new Set(["2026-08-24", "2026-08-25", "2026-08-26"]); // Mon-Wed only
    const result = reconcileFreezeState(checkIns, "2026-08-27", 1); // Thursday, week not over
    expect(result.freezeBank).toBe(1); // untouched starting bank, not an award
  });

  it("still requires zero freezes spent that week — hitting 5/7 doesn't help if the starting bank covered its own misses", () => {
    // No drain week here: the week's own 2 misses get auto-frozen from the fresh starting bank
    // (since bank > 0 going in), which disqualifies the week from also earning a new one. Today
    // is the following Monday so both rest days have actually passed (neither is "today").
    const week1 = partialWeek("2026-08-24", 5);
    const result = reconcileFreezeState(new Set(week1), "2026-08-31", 10);
    expect(result.freezeUsedDates).toHaveLength(2);
    expect(result.freezeBank).toBe(STARTING_FREEZE_BANK - 2);
  });

  it("is idempotent / never double-counts a perfect week across repeated reconciliation calls mid-week and after", () => {
    const week1 = partialWeek("2026-08-24", 5);
    const checkIns = new Set([...drainedStartWeek, ...week1]);

    const mid = reconcileFreezeState(checkIns, "2026-08-27", 5); // Thursday of week 1, not over yet
    expect(mid.freezeBank).toBe(0);

    const afterWeek1 = reconcileFreezeState(checkIns, "2026-08-30", 5);
    const afterWeek1Again = reconcileFreezeState(checkIns, "2026-08-30", 5); // same inputs, repeat call
    expect(afterWeek1.freezeBank).toBe(1);
    expect(afterWeek1Again).toEqual(afterWeek1); // pure function — never accumulates on re-evaluation
  });

  it("a second perfect week only earns independently once the bank has been spent back down to 0 — consecutive 5/7 weeks don't freely stack while a freeze remains, since each week's own rest days get auto-frozen first", () => {
    const week1 = partialWeek("2026-08-24", 5); // earns, bank 0 -> 1
    // A single check-in "drain" week: its first miss immediately spends the freeze week1 earned.
    const drainWeek2 = ["2026-08-31"];
    const week3 = partialWeek("2026-09-07", 5); // enters at bank 0, earns again, bank 0 -> 1
    const checkIns = new Set([...drainedStartWeek, ...week1, ...drainWeek2, ...week3]);
    const result = reconcileFreezeState(checkIns, "2026-09-13", 5);
    expect(result.freezeBank).toBe(1);
  });
});

describe("reconcileFreezeState — cap", () => {
  it("never exceeds the default cap even after several perfect (5/7) weeks in a row", () => {
    const weeks = ["2026-08-17", "2026-08-24", "2026-08-31", "2026-09-07", "2026-09-14"];
    const checkIns = new Set(weeks.flatMap((m) => partialWeek(m, 5)));
    const result = reconcileFreezeState(checkIns, "2026-09-21");
    expect(result.freezeBank).toBeLessThanOrEqual(FREEZE_BANK_CAP);
  });

  it("never exceeds an explicit custom cap", () => {
    const weeks = ["2026-08-17", "2026-08-24", "2026-08-31"];
    const checkIns = new Set(weeks.flatMap((m) => partialWeek(m, 7)));
    const result = reconcileFreezeState(checkIns, "2026-09-07", 1);
    expect(result.freezeBank).toBeLessThanOrEqual(1);
  });
});

describe("reconcileFreezeState — spending (isolated from earning via an unreachable threshold)", () => {
  const NEVER_PERFECT = 8; // impossible within a 7-day week — no week can ever earn

  it("auto-consumes a freeze for a single missed past day", () => {
    const checkIns = new Set(fullWeek("2026-08-24").filter((d) => d !== "2026-08-29")); // Saturday missing
    const result = reconcileFreezeState(checkIns, "2026-08-30", 2, NEVER_PERFECT); // that Sunday
    expect(result.freezeUsedDates).toEqual(["2026-08-29"]);
    expect(result.freezeBank).toBe(STARTING_FREEZE_BANK - 1);
  });

  it("applies freezes to the earliest missed days first and leaves the rest uncovered once the bank runs out", () => {
    const missing = new Set(["2026-08-24", "2026-08-25", "2026-08-26"]); // Mon, Tue, Wed missed
    const checkIns = new Set(fullWeek("2026-08-17").concat(fullWeek("2026-08-24").filter((d) => !missing.has(d))));
    const result = reconcileFreezeState(checkIns, "2026-08-31", 2, NEVER_PERFECT);
    expect(result.freezeUsedDates).toEqual(["2026-08-24", "2026-08-25"]);
    expect(result.freezeBank).toBe(0);
  });

  it("never applies a freeze to today, even when today is unmarked and the bank has balance", () => {
    const checkIns = new Set(fullWeek("2026-08-17"));
    const result = reconcileFreezeState(checkIns, "2026-08-24", 2, NEVER_PERFECT); // today unmarked
    expect(result.freezeUsedDates).not.toContain("2026-08-24");
    expect(result.freezeBank).toBe(STARTING_FREEZE_BANK);
  });
});
