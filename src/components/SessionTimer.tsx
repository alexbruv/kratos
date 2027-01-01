import { useCallback, useEffect, useRef, useState } from "react";
import { pop } from "../lib/confetti";
import { segmentAt, sessionSegments } from "../lib/plan";
import { SESSIONS } from "../lib/planData";
import type { SessionId } from "../lib/planData";
import { beep } from "../lib/sound";

export interface TimerRun {
  session: SessionId;
  slot: number | null; // null when started from Workouts rather than from a day's plan
  week: number;
}

export function SessionTimer({
  run,
  onDone,
  onRounds,
  onLogExtra,
  onClose,
}: {
  run: TimerRun;
  onDone: () => void; // the clock ran out
  onRounds: (rounds: number) => void;
  onLogExtra: () => void;
  onClose: () => void;
}) {
  const session = SESSIONS[run.session];
  const [segments] = useState(() => sessionSegments(run.session, run.week));
  const total = segments.reduce((sum, s) => sum + s.seconds, 0);

  // Elapsed time is measured from timestamps, not counted, so it stays right if the phone sleeps.
  const [banked, setBanked] = useState(0);
  const [startedAt, setStartedAt] = useState<number | null>(() => Date.now());
  const [now, setNow] = useState(() => Date.now());
  const [muted, setMuted] = useState(false);
  const [rounds, setRounds] = useState(0);

  const elapsed = banked + (startedAt === null ? 0 : Math.max(0, now - startedAt) / 1000);
  const finished = elapsed >= total;
  const { index, into } = segmentAt(segments, elapsed);
  const segment = segments[Math.min(index, segments.length - 1)];
  const left = Math.ceil(segment.seconds - into);
  const running = startedAt !== null;

  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  useEffect(() => {
    if (!running || finished) return;
    const timer = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(timer);
  }, [running, finished]);

  // Keep the screen on while the clock is going. The lock drops whenever the app is hidden, so
  // take it again on return.
  useEffect(() => {
    if (!running || finished || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let stopped = false;
    const take = () => {
      if (document.visibilityState !== "visible") return;
      navigator.wakeLock.request("screen").then(
        (l) => {
          if (stopped) void l.release();
          else lock = l;
        },
        () => {}, // refused (low battery, unsupported): the timer still works
      );
    };
    take();
    document.addEventListener("visibilitychange", take);
    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", take);
      void lock?.release();
    };
  }, [running, finished]);

  const sound = useCallback((hz: number, seconds?: number) => {
    if (!muted) beep(hz, seconds);
  }, [muted]);

  const lastIndex = useRef(0);
  const doneRef = useRef(false);
  useEffect(() => {
    if (finished) {
      if (doneRef.current) return;
      doneRef.current = true;
      sound(880, 0.5);
      setTimeout(() => sound(1175, 0.6), 180);
      pop(innerWidth / 2, innerHeight / 2, true);
      onDone();
    } else if (index !== lastIndex.current) {
      lastIndex.current = index;
      sound(990, 0.35);
    }
  }, [finished, index, onDone, sound]);

  const lastLeft = useRef(left);
  useEffect(() => {
    if (left === lastLeft.current) return;
    lastLeft.current = left;
    if (left < 4 && running && !finished) sound(660);
  }, [left, running, finished, sound]);

  function close() {
    if (finished && session.amrap && rounds > 0) onRounds(rounds);
    onClose();
  }

  function togglePause() {
    const t = Date.now();
    if (running) {
      setBanked(banked + (t - startedAt) / 1000);
      setStartedAt(null);
    } else {
      setStartedAt(t);
      setNow(t);
    }
  }

  function skip() {
    const t = Date.now();
    setBanked(segments.slice(0, index + 1).reduce((sum, s) => sum + s.seconds, 0));
    if (running) setStartedAt(t);
    setNow(t);
  }

  return (
    <dialog
      ref={dialogRef}
      className={session.shape}
      aria-label="Session timer"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="drain" style={{ transform: `scaleY(${finished ? 0 : Math.max(0, 1 - into / segment.seconds)})` }} />
      <div className="tm">
        {finished ? (
          <div className="mid">
            <h2>{session.n} done</h2>
            {session.amrap ? (
              <>
                <p>How many full rounds did you finish in total?</p>
                <div className="row">
                  <button type="button" className="btn ico" onClick={() => setRounds(Math.max(0, rounds - 1))} aria-label="One fewer">
                    −
                  </button>
                  <b className="rounds num" aria-live="polite">{rounds}</b>
                  <button type="button" className="btn ico" onClick={() => setRounds(rounds + 1)} aria-label="One more">
                    +
                  </button>
                </div>
              </>
            ) : (
              <p>Give it at least an hour before the next one.</p>
            )}
            {run.slot === null ? (
              <>
                <button
                  type="button"
                  className="btn go"
                  onClick={() => {
                    onLogExtra();
                    close();
                  }}
                >
                  Log as extra workout
                </button>
                <button type="button" className="btn" onClick={close}>
                  Finish without logging
                </button>
              </>
            ) : (
              <button type="button" className="btn go" onClick={close}>
                Save and close
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="row sp">
              <b>{session.n}</b>
              <div className="row">
                <button type="button" className="btn" onClick={() => setMuted(!muted)}>
                  {muted ? "Sound off" : "Sound on"}
                </button>
                <button type="button" className="btn" onClick={close}>
                  Close
                </button>
              </div>
            </div>
            <div className="pips">
              {segments.map((_, i) => (
                <i key={i} className={i <= index ? "on" : undefined} />
              ))}
            </div>
            <div className="mid">
              <h2>{segment.name}</h2>
              <p>
                {segment.list
                  ? segment.list.map((line) => (
                      <span key={line}>
                        {line}
                        <br />
                      </span>
                    ))
                  : segment.detail}
                {segment.list && segment.detail && <small>{segment.detail}</small>}
              </p>
              <div key={left < 4 ? left : "steady"} className={`clock${left < 4 ? " tick" : ""}`} role="timer">
                {left > 99 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : left}
              </div>
              {segment.list ? (
                <button type="button" className="btn go" onClick={() => setRounds(rounds + 1)}>
                  Round done: {rounds}
                </button>
              ) : (
                <p>{segments[index + 1] ? `Next: ${segments[index + 1].name}` : "Last one"}</p>
              )}
            </div>
            <div className="row" style={{ justifyContent: "center" }}>
              <button type="button" className="btn go" onClick={togglePause}>
                {running ? "Pause" : "Carry on"}
              </button>
              <button type="button" className="btn" style={{ minHeight: 60 }} onClick={skip}>
                Skip
              </button>
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}
