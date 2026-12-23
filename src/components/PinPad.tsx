import { useEffect, useRef, useState } from "react";
import type { SessionId } from "../lib/planData";
import { Shape } from "./Shape";

const LENGTH = 4;
const SLOTS: SessionId[] = ["A", "B", "D", "E"];

/** On-screen keypad that also takes typing. Submits by itself on the fourth digit. */
export function PinPad({
  title,
  note,
  error,
  onComplete,
  onCancel,
}: {
  title: string;
  note?: string;
  error?: string | null;
  onComplete: (pin: string) => void | Promise<void>;
  onCancel?: () => void;
}) {
  const [digits, setDigits] = useState("");
  const [busy, setBusy] = useState(false);
  // Refs, so fast typing never works from a stale value.
  const entered = useRef("");
  const busyRef = useRef(false);

  async function press(key: string) {
    if (busyRef.current) return;
    entered.current = key === "back" ? entered.current.slice(0, -1) : entered.current + key;
    setDigits(entered.current);
    if (entered.current.length < LENGTH) return;
    busyRef.current = true;
    setBusy(true);
    // Long enough to see the last shape fill in.
    await new Promise((r) => setTimeout(r, 150));
    await onComplete(entered.current);
    entered.current = "";
    busyRef.current = false;
    setDigits("");
    setBusy(false);
  }

  const pressRef = useRef(press);
  useEffect(() => {
    pressRef.current = press;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (/^[0-9]$/.test(e.key)) void pressRef.current(e.key);
      else if (e.key === "Backspace") void pressRef.current("back");
      else return;
      e.preventDefault();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="mid pin">
      <h2>{title}</h2>
      <div className={`slots${error && !digits ? " wrong" : ""}`} role="img" aria-label={`${digits.length} of ${LENGTH} digits entered`}>
        {SLOTS.map((shape, i) => (
          <span key={shape} className={i < digits.length ? "on" : undefined}>
            <Shape id={shape} />
          </span>
        ))}
      </div>
      <p className="pin-note" role="status">
        {busy ? "Checking…" : error && !digits ? error : note}
      </p>
      <div className="keys">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
          <button key={d} type="button" onClick={() => press(d)}>
            {d}
          </button>
        ))}
        {onCancel ? (
          <button type="button" className="word" onClick={onCancel}>
            Cancel
          </button>
        ) : (
          <span />
        )}
        <button type="button" onClick={() => press("0")}>
          0
        </button>
        <button type="button" className="word" onClick={() => press("back")} disabled={!digits}>
          Delete
        </button>
      </div>
    </div>
  );
}

/** Asks for a new PIN twice. Mount fresh each time. */
export function NewPin({
  title,
  note,
  onChosen,
  onCancel,
}: {
  title: string;
  note?: string;
  onChosen: (pin: string) => Promise<string | null>; // resolves to an error to show
  onCancel?: () => void;
}) {
  const [first, setFirst] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  return first === null ? (
    <PinPad
      key="first"
      title={title}
      note={note}
      error={error}
      onCancel={onCancel}
      onComplete={(pin) => {
        setError(null);
        setFirst(pin);
      }}
    />
  ) : (
    <PinPad
      key="again"
      title="Enter it again"
      note="Just to make sure."
      onCancel={onCancel}
      onComplete={async (pin) => {
        const problem = pin === first ? await onChosen(pin) : "Those didn’t match. Start again.";
        if (problem) {
          setError(problem);
          setFirst(null);
        }
      }}
    />
  );
}
