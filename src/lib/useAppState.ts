import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { apiFetch } from "./auth";
import { todayStr } from "./dates";
import { reconcileFreezeState } from "./freeze";
import { findNewlyUnlocked, generateId } from "./milestones";
import { createInitialState, loadState, saveState } from "./storage";
import { currentStreak, getDayState, longestStreak, totalDaysLogged } from "./streak";
import type { DayState } from "./streak";
import { normalizePlan, setPlanFields, trainedDates } from "./planLog";
import { DEFAULT_REMINDER_TIME, isValidReminderTime } from "./reminders";
import { isPushSupported, urlBase64ToUint8Array, VAPID_PUBLIC_KEY } from "./push";
import { fetchRemoteState, mergeStates, pushRemoteState, statesEqual } from "./sync";
import type { AppState, Milestone, MilestoneMetric } from "./types";
import { FREEZE_BANK_CAP } from "./types";

export type SyncStatus = "idle" | "syncing" | "synced" | "offline" | "error";

export type PushSetupStatus = "idle" | "working" | "error";

function currentNotificationPermission(): NotificationPermission | "unsupported" {
  return typeof Notification === "undefined" ? "unsupported" : Notification.permission;
}

async function postJson(path: string, body: unknown): Promise<boolean> {
  try {
    const res = await apiFetch(path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/** Registers (or updates) this device's push subscription with the server — the piece that
 * makes reminders arrive even when the app is fully closed, unlike the old tab-must-be-open
 * local-notification approach. */
async function subscribeThisDevice(reminderTime: string): Promise<boolean> {
  if (!isPushSupported()) return false;
  try {
    const registration = await navigator.serviceWorker.ready;
    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY) as BufferSource,
      });
    }
    const json = subscription.toJSON();
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return await postJson("/api/push-subscribe", { subscription: json, timeZone, reminderTime });
  } catch {
    // subscribe() rejects for several reasons outside our control (offline, the user dismissing
    // the OS-level permission prompt, an expired push service registration) — all of them mean
    // the same thing to the caller: this device isn't set up for push right now.
    return false;
  }
}

async function unsubscribeThisDevice(): Promise<void> {
  if (!isPushSupported()) return;
  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (!subscription) return;
    const endpoint = subscription.endpoint;
    await subscription.unsubscribe();
    await postJson("/api/push-unsubscribe", { endpoint });
  } catch {
    // Turning reminders off should never get the user stuck — worst case, a stale subscription
    // stays registered server-side (harmless: reminderEnabled is already false locally) and the
    // next successful toggle re-syncs it.
  }
}

export function useAppState() {
  const [state, setState] = useState<AppState>(() => loadState());
  const [today, setToday] = useState(() => todayStr());
  const [freezeToastOpen, setFreezeToastOpen] = useState(false);
  const [celebrationQueue, setCelebrationQueue] = useState<Milestone[]>([]);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("idle");
  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | "unsupported"
  >(currentNotificationPermission);

  // Keep "today" fresh across a real midnight rollover in a long-lived tab.
  useEffect(() => {
    const refresh = () => setToday(todayStr());
    const interval = setInterval(refresh, 60_000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  // Days ahead of today can hold logged meals but never a trained day.
  const checkInDates = useMemo(
    () =>
      new Set([...trainedDates({ checkIns: state.checkIns, plan: state.plan })].filter((d) => d <= today)),
    [state.checkIns, state.plan, today],
  );

  const freeze = useMemo(
    () => reconcileFreezeState(checkInDates, today, FREEZE_BANK_CAP),
    [checkInDates, today],
  );
  const freezeUsedDates = useMemo(() => new Set(freeze.freezeUsedDates), [freeze.freezeUsedDates]);
  const gimmeUsedDates = useMemo(() => new Set(freeze.gimmeUsedDates), [freeze.gimmeUsedDates]);
  // Gimme days and regular freezes are interchangeable for streak continuity — only the History
  // grid needs to tell them apart (via getDayState below).
  const protectedDates = useMemo(
    () => new Set([...freezeUsedDates, ...gimmeUsedDates]),
    [freezeUsedDates, gimmeUsedDates],
  );

  const currentStreakDays = useMemo(
    () => currentStreak(checkInDates, protectedDates, today),
    [checkInDates, protectedDates, today],
  );
  const longestStreakDays = useMemo(
    () => longestStreak(checkInDates, protectedDates, today),
    [checkInDates, protectedDates, today],
  );
  const totalDays = useMemo(() => totalDaysLogged(checkInDates), [checkInDates]);
  const totalExtraWorkouts = state.extraWorkouts.length;

  const dayState = useCallback(
    (date: string): DayState => getDayState(date, checkInDates, freezeUsedDates, gimmeUsedDates, today),
    [checkInDates, freezeUsedDates, gimmeUsedDates, today],
  );

  // The full snapshot — local state plus the freshly-reconciled freeze fields — used for
  // localStorage persistence, export, and Blobs sync alike.
  const canonicalState = useMemo<AppState>(
    () => ({
      ...state,
      freezeBank: freeze.freezeBank,
      freezeUsedDates: freeze.freezeUsedDates,
      gimmeUsedDates: freeze.gimmeUsedDates,
      lastEvaluatedWeek: freeze.lastEvaluatedWeek,
    }),
    [state, freeze],
  );

  useEffect(() => {
    saveState(canonicalState);
  }, [canonicalState]);

  // Refs so the sync effects below can read the latest local/canonical state without
  // depending on it (which would re-run the pull-and-merge cycle on every check-in).
  const canonicalStateRef = useRef(canonicalState);
  useEffect(() => {
    canonicalStateRef.current = canonicalState;
  }, [canonicalState]);

  // Gates the "push on change" effect until the initial pull+merge has finished, so a stale
  // pre-merge write can never race ahead of it and clobber the remote.
  const hasInitialSyncedRef = useRef(false);

  // Reset and import replace everything on purpose, so the next sync must overwrite the shared
  // copy instead of merging with it (which would bring back what was just cleared).
  const overwriteRemoteRef = useRef(false);
  const syncRunningRef = useRef(false);
  const syncAgainRef = useRef(false);

  /**
   * Pull the shared blob, merge it in, push the result. Always in that order: pushing without
   * pulling first would let a PC left open all day overwrite what the phone logged meanwhile.
   */
  const syncNow = useCallback(async () => {
    if (syncRunningRef.current) {
      syncAgainRef.current = true;
      return;
    }
    syncRunningRef.current = true;
    setSyncStatus("syncing");
    let ok = false;
    do {
      syncAgainRef.current = false;
      const overwrite = overwriteRemoteRef.current;
      const remote = overwrite ? null : await fetchRemoteState();
      if (remote === undefined) {
        ok = false;
        continue;
      }
      // The user reset or imported while that pull was in flight: go round again and overwrite.
      if (overwriteRemoteRef.current !== overwrite) {
        syncAgainRef.current = true;
        continue;
      }
      if (remote) {
        setState((prev) => {
          const merged = mergeStates(prev, remote);
          return statesEqual(prev, merged)
            ? prev
            : {
                ...prev,
                checkIns: merged.checkIns,
                extraWorkouts: merged.extraWorkouts,
                deletedExtraWorkoutIds: merged.deletedExtraWorkoutIds,
                milestones: merged.milestones,
                deletedMilestoneIds: merged.deletedMilestoneIds,
                plan: merged.plan,
              };
        });
      }
      // Edits made during the pull are in local state already and go up on the next round.
      const toPush = remote ? mergeStates(canonicalStateRef.current, remote) : canonicalStateRef.current;
      ok = remote && statesEqual(toPush, remote) ? true : await pushRemoteState(toPush);
      if (ok && overwrite) overwriteRemoteRef.current = false;
    } while (syncAgainRef.current);
    hasInitialSyncedRef.current = true;
    syncRunningRef.current = false;
    setSyncStatus(ok ? "synced" : "offline");
  }, []);

  // On open, whenever the app comes back to the front, and when connectivity returns.
  useEffect(() => {
    void syncNow();
    const onVisible = () => {
      if (document.visibilityState === "visible" && !syncRunningRef.current) void syncNow();
    };
    const onOnline = () => void syncNow();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onOnline);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onOnline);
    };
  }, [syncNow]);

  // After any local change, debounced so a burst of taps is one request.
  useEffect(() => {
    if (!hasInitialSyncedRef.current && !syncRunningRef.current) return;
    const timer = setTimeout(() => void syncNow(), 800);
    return () => clearTimeout(timer);
  }, [canonicalState, syncNow]);

  // Surface a one-time toast whenever the freeze bank increases after the initial load.
  const prevBankRef = useRef<number | null>(null);
  useEffect(() => {
    if (prevBankRef.current === null) {
      prevBankRef.current = freeze.freezeBank;
      return;
    }
    if (freeze.freezeBank > prevBankRef.current) {
      setFreezeToastOpen(true);
    }
    prevBankRef.current = freeze.freezeBank;
  }, [freeze.freezeBank]);

  // Unlock (and queue a celebration for) any milestone the current streak has newly reached.
  // Guarded by a ref (not just the effect deps) so React's dev-mode double-invocation of
  // effects can never enqueue the same milestone's celebration twice.
  const queuedMilestoneIdsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    const unlocked = findNewlyUnlocked(state.milestones, currentStreakDays, totalExtraWorkouts).filter(
      (m) => !queuedMilestoneIdsRef.current.has(m.id),
    );
    if (unlocked.length === 0) return;
    for (const m of unlocked) queuedMilestoneIdsRef.current.add(m.id);

    const now = new Date().toISOString();
    const unlockedIds = new Set(unlocked.map((m) => m.id));
    setState((prev) => ({
      ...prev,
      milestones: prev.milestones.map((m) =>
        unlockedIds.has(m.id) ? { ...m, unlockedAt: now } : m,
      ),
    }));
    setCelebrationQueue((q) => [...q, ...unlocked.map((m) => ({ ...m, unlockedAt: now }))]);
  }, [currentStreakDays, totalExtraWorkouts, state.milestones]);

  // Reconcile the locally-persisted "reminders on" flag against the browser's real push
  // subscription state on mount — permission can be revoked (or site data cleared) outside the
  // app's control, so a stale "enabled" flag shouldn't be trusted blindly. Re-subscribing here
  // also re-registers with the server after e.g. a service worker update.
  const [pushSetupStatus, setPushSetupStatus] = useState<PushSetupStatus>("idle");
  const [pushSetupError, setPushSetupError] = useState<string | null>(null);
  useEffect(() => {
    if (!isPushSupported()) return;
    if (currentNotificationPermission() !== "granted") return;
    if (!(state.reminderEnabled ?? false)) return;
    subscribeThisDevice(state.reminderTime ?? DEFAULT_REMINDER_TIME).catch(() => {
      // Best-effort — a failed re-subscribe on mount isn't worth surfacing an error for; the
      // user will notice via the Settings toggle if it's actually broken.
    });
    // Only ever re-run this reconciliation on mount, not on every reminderTime edit (that's
    // handled by setReminderTime below).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const requestNotificationPermission = useCallback(async (): Promise<
    NotificationPermission | "unsupported"
  > => {
    if (typeof Notification === "undefined") return "unsupported";
    const result = await Notification.requestPermission();
    setNotificationPermission(result);
    return result;
  }, []);

  const setReminderEnabled = useCallback(
    async (enabled: boolean): Promise<boolean> => {
      setPushSetupStatus("working");
      setPushSetupError(null);
      if (!enabled) {
        await unsubscribeThisDevice();
        setState((prev) => ({ ...prev, reminderEnabled: false }));
        setPushSetupStatus("idle");
        return true;
      }

      if (!isPushSupported()) {
        setPushSetupStatus("error");
        setPushSetupError("This browser doesn't support push notifications.");
        return false;
      }

      const ok = await subscribeThisDevice(state.reminderTime ?? DEFAULT_REMINDER_TIME);
      if (ok) {
        setState((prev) => ({ ...prev, reminderEnabled: true }));
        setPushSetupStatus("idle");
        return true;
      }
      setPushSetupStatus("error");
      setPushSetupError("Couldn't set up push notifications — check your connection and try again.");
      return false;
    },
    [state.reminderTime],
  );

  const setReminderTime = useCallback(
    (time: string) => {
      if (!isValidReminderTime(time)) return;
      setState((prev) => ({ ...prev, reminderTime: time }));
      if (state.reminderEnabled) {
        subscribeThisDevice(time).catch(() => {
          // Best-effort re-registration — the local reminderTime still updates either way, and
          // the next successful subscribe (e.g. after connectivity returns) will pick it up.
        });
      }
    },
    [state.reminderEnabled],
  );

  const sendTestNotification = useCallback(async (): Promise<boolean> => {
    if (!isPushSupported()) return false;
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (!subscription) return false;
    return postJson("/api/push-test", { endpoint: subscription.endpoint });
  }, []);

  const updatePlan = useCallback((docId: string, values: Record<string, unknown>) => {
    setState((prev) => ({ ...prev, plan: setPlanFields(prev.plan, docId, values) }));
  }, []);

  // A workout on top of the day's planned sessions. It counts towards bonus rewards, never the
  // streak.
  const addExtraWorkout = useCallback(() => {
    setState((prev) => ({
      ...prev,
      extraWorkouts: [...prev.extraWorkouts, { id: generateId(), date: today }],
    }));
  }, [today]);

  // Undo for a mis-tap — only ever removes one of today's own entries, never an earlier day's.
  const removeLastExtraWorkoutToday = useCallback(() => {
    setState((prev) => {
      const last = prev.extraWorkouts.findLast((w) => w.date === today);
      if (!last) return prev;
      return {
        ...prev,
        extraWorkouts: prev.extraWorkouts.filter((w) => w.id !== last.id),
        deletedExtraWorkoutIds: [...prev.deletedExtraWorkoutIds, last.id],
      };
    });
  }, [today]);

  const addCustomReward = useCallback(
    (days: number, title: string, note: string | undefined, metric: MilestoneMetric = "streak") => {
      setState((prev) => {
        const currentValue = metric === "extraWorkouts" ? totalExtraWorkouts : currentStreakDays;
        const alreadyAchieved = days <= currentValue;
        const milestone: Milestone = {
          id: generateId(),
          days,
          label: title,
          note,
          source: "custom",
          metric,
          unlockedAt: alreadyAchieved ? new Date().toISOString() : undefined,
        };
        return { ...prev, milestones: [...prev.milestones, milestone] };
      });
    },
    [currentStreakDays, totalExtraWorkouts],
  );

  // Built-in or custom — every reward is editable, since this is a single-user app and the
  // ladder is entirely the user's own to tune. updatedAt lets multi-device sync know this edit
  // should win over whatever an unedited (or older-edited) copy elsewhere still has.
  const editReward = useCallback((id: string, updates: { days?: number; title?: string; note?: string }) => {
    setState((prev) => ({
      ...prev,
      milestones: prev.milestones.map((m) =>
        m.id === id
          ? {
              ...m,
              days: updates.days ?? m.days,
              label: updates.title ?? m.label,
              note: updates.note ?? m.note,
              updatedAt: new Date().toISOString(),
            }
          : m,
      ),
    }));
  }, []);

  // Deletion is a tombstone, not just a filter — otherwise syncing with a device that still has
  // an older, pre-deletion copy would resurrect it.
  const deleteReward = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      milestones: prev.milestones.filter((m) => m.id !== id),
      deletedMilestoneIds: prev.deletedMilestoneIds.includes(id)
        ? prev.deletedMilestoneIds
        : [...prev.deletedMilestoneIds, id],
    }));
  }, []);

  const setTheme = useCallback((theme: "light" | "dark") => {
    setState((prev) => ({ ...prev, theme }));
  }, []);

  const dismissFreezeToast = useCallback(() => setFreezeToastOpen(false), []);

  const dismissCelebration = useCallback(() => {
    setCelebrationQueue((q) => q.slice(1));
  }, []);

  const exportData = useCallback((): string => {
    return JSON.stringify(canonicalState, null, 2);
  }, [canonicalState]);

  const importData = useCallback((json: string): boolean => {
    try {
      const parsed = JSON.parse(json) as Partial<AppState>;
      if (!Array.isArray(parsed.checkIns)) return false;
      setState({
        ...createInitialState(),
        ...parsed,
        milestones: parsed.milestones?.length ? parsed.milestones : createInitialState().milestones,
        plan: normalizePlan(parsed.plan),
      });
      overwriteRemoteRef.current = true;
      queuedMilestoneIdsRef.current.clear();
      return true;
    } catch {
      return false;
    }
  }, []);

  const resetData = useCallback(() => {
    overwriteRemoteRef.current = true;
    setState(createInitialState());
    setCelebrationQueue([]);
    setFreezeToastOpen(false);
    prevBankRef.current = null;
    queuedMilestoneIdsRef.current.clear();
  }, []);

  return {
    state,
    today,
    checkInDates,
    protectedDates,
    freezeBank: freeze.freezeBank,
    currentStreakDays,
    longestStreakDays,
    totalDays,
    totalExtraWorkouts,
    extraWorkoutsToday: state.extraWorkouts.filter((w) => w.date === today).length,
    dayState,
    milestones: state.milestones,
    theme: state.theme ?? "light",
    isTodayDone: checkInDates.has(today),
    freezeToastOpen,
    dismissFreezeToast,
    celebration: celebrationQueue[0] ?? null,
    dismissCelebration,
    plan: state.plan,
    updatePlan,
    addExtraWorkout,
    removeLastExtraWorkoutToday,
    addCustomReward,
    editReward,
    deleteReward,
    setTheme,
    exportData,
    importData,
    resetData,
    syncStatus,
    reminderEnabled: state.reminderEnabled ?? false,
    reminderTime: state.reminderTime ?? DEFAULT_REMINDER_TIME,
    notificationPermission,
    pushSetupStatus,
    pushSetupError,
    requestNotificationPermission,
    setReminderEnabled,
    setReminderTime,
    sendTestNotification,
  };
}
