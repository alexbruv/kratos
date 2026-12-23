import { useCallback, useEffect, useState } from "react";
import { Backdrop } from "./components/Backdrop";
import { CelebrationOverlay } from "./components/CelebrationOverlay";
import { Header } from "./components/Header";
import { SessionTimer } from "./components/SessionTimer";
import type { TimerRun } from "./components/SessionTimer";
import { addDaysStr } from "./lib/dates";
import { planSettings, planWeek } from "./lib/plan";
import { dayDoc, planNumber } from "./lib/planLog";
import { SCREENS } from "./lib/screens";
import type { Screen } from "./lib/screens";
import { unlockSound } from "./lib/sound";
import { useAppState } from "./lib/useAppState";
import { Goals } from "./screens/Goals";
import { Meals } from "./screens/Meals";
import { Progress } from "./screens/Progress";
import { Settings } from "./screens/Settings";
import { Today } from "./screens/Today";
import { Workouts } from "./screens/Workouts";

function screenFromHash(): Screen {
  const id = location.hash.slice(1);
  return SCREENS.find((s) => s === id) ?? "today";
}

/** The current tab lives in the URL, so the phone's back button moves between tabs. */
function useScreen(): Screen {
  const [screen, setScreen] = useState(screenFromHash);
  useEffect(() => {
    const onChange = () => {
      setScreen(screenFromHash());
      scrollTo(0, 0);
    };
    addEventListener("hashchange", onChange);
    return () => removeEventListener("hashchange", onChange);
  }, []);
  return screen;
}

interface Toast {
  message: string;
  undo?: () => void;
}

function App() {
  const screen = useScreen();
  const app = useAppState();
  const { today, plan, updatePlan } = app;

  // null follows today, so an app left open overnight moves on to the new day by itself.
  const [pickedDay, setPickedDay] = useState<string | null>(null);
  const day = pickedDay ?? today;
  const pickDay = (date: string) => setPickedDay(date === today ? null : date);
  const moveDay = (days: number) => pickDay(addDaysStr(day, days));

  const [toast, setToast] = useState<Toast | null>(null);
  const showToast = useCallback((message: string, undo?: () => void) => setToast({ message, undo }), []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(timer);
  }, [toast]);

  const { freezeToastOpen, dismissFreezeToast } = app;
  useEffect(() => {
    if (!freezeToastOpen) return;
    showToast("Five days trained. Freeze banked.");
    dismissFreezeToast();
  }, [freezeToastOpen, dismissFreezeToast, showToast]);

  // The day is fixed when the timer starts, so finishing just after midnight logs the right one.
  const [run, setRun] = useState<(TimerRun & { day: string }) | null>(null);
  const start = (next: TimerRun) => {
    unlockSound();
    setRun({ ...next, day: next.slot === null ? today : day });
  };
  const finishRun = useCallback(() => {
    if (run && run.slot !== null) updatePlan(dayDoc(run.day), { [`done.${run.slot}`]: true });
  }, [run, updatePlan]);

  useEffect(() => {
    const dark = app.theme === "dark";
    document.documentElement.classList.toggle("dark", dark);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#12131a" : "#ffffff");
  }, [app.theme]);

  return (
    <>
      <Backdrop />
      <Header screen={screen} streak={app.currentStreakDays} />
      <main>
        <div id="view" key={screen}>
          {screen === "today" && (
            <Today app={app} day={day} onPickDay={pickDay} onMoveDay={moveDay} onStart={start} onToast={showToast} />
          )}
          {screen === "workouts" && (
            <Workouts week={planWeek(planSettings(plan, today).start, today)} onStart={start} />
          )}
          {screen === "meals" && (
            <Meals app={app} day={day} onPickDay={pickDay} onMoveDay={moveDay} onToast={showToast} />
          )}
          {screen === "progress" && (
            <Progress
              app={app}
              onOpenDay={(date) => {
                pickDay(date);
                location.hash = "today";
              }}
            />
          )}
          {screen === "goals" && <Goals app={app} />}
          {screen === "settings" && <Settings app={app} />}
        </div>
      </main>

      {toast && (
        <div id="toast" role="status">
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => {
              toast.undo?.();
              setToast(null);
            }}
          >
            {toast.undo ? "Undo" : "OK"}
          </button>
        </div>
      )}

      {run && (
        <SessionTimer
          run={run}
          onDone={finishRun}
          onRounds={(rounds) => {
            const field = `rounds.${run.session}`;
            // Several goes in a day keep the best one.
            updatePlan(dayDoc(run.day), { [field]: Math.max(rounds, planNumber(plan, dayDoc(run.day), field)) });
          }}
          onLogExtra={app.addExtraWorkout}
          onClose={() => setRun(null)}
        />
      )}
      {/* Waits for the timer to close, so a goal never covers the "how many rounds?" question. */}
      {!run && app.celebration && (
        <CelebrationOverlay key={app.celebration.id} milestone={app.celebration} onDismiss={app.dismissCelebration} />
      )}
    </>
  );
}

export default App;
