import { describe, expect, it } from "vitest";
import { addDaysStr } from "../dates";
import { GIMME_DAYS_PER_WEEK, reconcileFreezeState } from "../freeze";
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
      gimmeUsedDates: [],
      lastEvaluatedWeek: undefined,
    });
  });

  it("clamps the starting bank to a lower cap", () => {
    expect(reconcileFreezeState(new Set(), "2026-08-28", 1).freezeBank).toBe(1);
  });

  it("never spends a starting freeze on a day before the app was ever used, even when the first check-in isn't a Monday", () => {
    // 2026-08-26 is a Wednesday. Monday/Tuesday of that week were never "missed" by the user —
    // the app simply didn't exist for them yet — so they must not burn the starting bank.
    const result = reconcileFreezeState(new Set(["2026-08-26"]), "2026-08-26");
    expect(result.freezeBank).toBe(STARTING_FREEZE_BANK);
    expect(result.freezeUsedDates).toEqual([]);
    expect(result.gimmeUsedDates).toEqual([]);
  });
});

describe("reconcileFreezeState — gimme days (first 2 misses a week are free)", () => {
  it("costs nothing out of the bank for up to GIMME_DAYS_PER_WEEK misses, and they land in gimmeUsedDates, not freezeUsedDates", () => {
    expect(GIMME_DAYS_PER_WEEK).toBe(2);
    const week1 = partialWeek("2026-08-24", 5); // Mon-Fri done, Sat/Sun missed (2 misses)
    const result = reconcileFreezeState(new Set(week1), "2026-08-31");
    expect(result.gimmeUsedDates).toEqual(["2026-08-29", "2026-08-30"]);
    expect(result.freezeUsedDates).toEqual([]);
    expect(result.freezeBank).toBe(STARTING_FREEZE_BANK); // untouched — both misses were gimmes
  });

  it("only draws from the regular bank on a miss beyond the gimme allowance", () => {
    const week1 = partialWeek("2026-08-24", 4); // Mon-Thu done; Fri, Sat, Sun missed (3 misses)
    const result = reconcileFreezeState(new Set(week1), "2026-08-31");
    // Fri + Sat are gimmes; Sun is the 3rd miss and draws from the bank.
    expect(result.gimmeUsedDates).toEqual(["2026-08-28", "2026-08-29"]);
    expect(result.freezeUsedDates).toEqual(["2026-08-30"]);
    expect(result.freezeBank).toBe(STARTING_FREEZE_BANK - 1);
  });

  it("breaks the streak-protecting chain once both gimmes and the bank are exhausted", () => {
    const week1 = partialWeek("2026-08-24", 2); // Mon, Tue done; Wed-Sun missed (5 misses)
    const result = reconcileFreezeState(new Set(week1), "2026-08-31", 1); // only 1 regular freeze
    // Wed, Thu = gimmes; Fri = the one regular freeze; Sat, Sun = genuinely uncovered (missed).
    expect(result.gimmeUsedDates).toEqual(["2026-08-26", "2026-08-27"]);
    expect(result.freezeUsedDates).toEqual(["2026-08-28"]);
    expect(result.freezeBank).toBe(0);
  });

  it("never applies a gimme or a freeze to today", () => {
    const result = reconcileFreezeState(new Set(["2026-08-24"]), "2026-08-25"); // yesterday done, today unmarked
    expect(result.freezeUsedDates).not.toContain("2026-08-25");
    expect(result.gimmeUsedDates).not.toContain("2026-08-25");
  });
});

describe("reconcileFreezeState — perfect week: 5/7 real check-ins earns a freeze at week's end", () => {
  it("awards +1 for a week with exactly 5 real check-ins (2 gimme days used), since gimmes never cost anything", () => {
    const week1 = partialWeek("2026-08-24", 5); // Mon-Fri done, Sat/Sun as gimmes
    // Drain the bank first so the award is actually visible rather than clamped at the cap.
    const drained = reconcileFreezeState(new Set(week1), "2026-08-31", 0);
    expect(drained.freezeBank).toBe(0); // cap 0: proves nothing carries over from starting bank
    const result = reconcileFreezeState(new Set(week1), "2026-08-31", 5); // cap high enough to see it
    expect(result.freezeBank).toBe(STARTING_FREEZE_BANK + 1);
    expect(result.gimmeUsedDates).toEqual(["2026-08-29", "2026-08-30"]);
    expect(result.freezeUsedDates).toEqual([]); // the award never touched the regular bank
  });

  it("does not award a freeze at only 4/7 real check-ins", () => {
    const week1 = partialWeek("2026-08-24", 4);
    const result = reconcileFreezeState(new Set(week1), "2026-08-31", 5);
    expect(result.freezeBank).toBe(STARTING_FREEZE_BANK - 1); // the 3rd miss's cost, no award
  });

  it("does not award a freeze for an incomplete week still in progress", () => {
    const checkIns = new Set(["2026-08-24", "2026-08-25", "2026-08-26"]); // Mon-Wed only
    const result = reconcileFreezeState(checkIns, "2026-08-27"); // Thursday, week not over
    expect(result.freezeBank).toBe(STARTING_FREEZE_BANK);
  });

  it("awards the freeze immediately once today is the Sunday that completes 5/7, without waiting for Monday", () => {
    const week1 = partialWeek("2026-08-24", 5);
    const result = reconcileFreezeState(new Set(week1), "2026-08-30", 5); // today is that Sunday
    expect(result.freezeBank).toBe(STARTING_FREEZE_BANK + 1);
  });

  it("stacks a freeze for every consecutive perfect (5/7) week, since gimme days never disqualify one", () => {
    const weeks = ["2026-08-24", "2026-08-31", "2026-09-07"];
    const checkIns = new Set(weeks.flatMap((m) => partialWeek(m, 5)));
    const result = reconcileFreezeState(checkIns, "2026-09-13", 10); // cap high enough to see all 3
    expect(result.freezeBank).toBe(STARTING_FREEZE_BANK + 3);
    expect(result.freezeUsedDates).toEqual([]); // never once touched the regular bank
  });

  it("is idempotent / never double-counts a perfect week across repeated reconciliation calls", () => {
    const week1 = partialWeek("2026-08-24", 5);
    const checkIns = new Set(week1);
    const mid = reconcileFreezeState(checkIns, "2026-08-27", 5); // Thursday, not over yet
    const afterWeek1 = reconcileFreezeState(checkIns, "2026-08-30", 5);
    const afterWeek1Again = reconcileFreezeState(checkIns, "2026-08-30", 5);
    expect(mid.freezeBank).toBe(STARTING_FREEZE_BANK);
    expect(afterWeek1.freezeBank).toBe(STARTING_FREEZE_BANK + 1);
    expect(afterWeek1Again).toEqual(afterWeek1);
  });
});

describe("reconcileFreezeState — cap", () => {
  it("never exceeds the default cap even after several perfect (5/7) weeks in a row", () => {
    const weeks = ["2026-08-24", "2026-08-31", "2026-09-07", "2026-09-14"];
    const checkIns = new Set(weeks.flatMap((m) => partialWeek(m, 5)));
    const result = reconcileFreezeState(checkIns, "2026-09-21");
    expect(result.freezeBank).toBeLessThanOrEqual(FREEZE_BANK_CAP);
    expect(result.freezeBank).toBe(FREEZE_BANK_CAP); // reaches it easily since gimmes never cost
  });

  it("never exceeds an explicit custom cap", () => {
    const weeks = ["2026-08-24", "2026-08-31"];
    const checkIns = new Set(weeks.flatMap((m) => partialWeek(m, 7)));
    const result = reconcileFreezeState(checkIns, "2026-09-07", 1);
    expect(result.freezeBank).toBeLessThanOrEqual(1);
  });
});
