import type { CSSProperties, ReactNode } from "react";
import { burst } from "../lib/confetti";
import { TickIcon } from "./Shape";

export function CheckButton({
  on,
  label,
  onToggle,
  disabled,
  big,
}: {
  on: boolean;
  label: string;
  onToggle: (on: boolean) => void;
  disabled?: boolean;
  big?: boolean; // full celebration when this tick finishes the set
}) {
  return (
    <button
      type="button"
      className="ck"
      aria-pressed={on}
      aria-label={label}
      disabled={disabled}
      onClick={(e) => {
        if (!on) burst(e.currentTarget, big);
        onToggle(!on);
      }}
    >
      <TickIcon />
    </button>
  );
}

export function CheckRow({
  on,
  title,
  sub,
  end,
  onToggle,
  disabled,
  strike = true,
}: {
  on: boolean;
  title: string;
  sub?: string;
  end?: ReactNode;
  onToggle: (on: boolean) => void;
  disabled?: boolean;
  strike?: boolean;
}) {
  return (
    <div className="li" data-on={on && strike ? "" : undefined}>
      <CheckButton on={on} label={title} onToggle={onToggle} disabled={disabled} />
      <div>
        <span className="t">{title}</span>
        {sub && (
          <>
            <br />
            <span className="m s">{sub}</span>
          </>
        )}
      </div>
      {end}
    </div>
  );
}

export function Bar({ value, max, color }: { value: number; max: number; color: "red" | "blue" | "yel" }) {
  const share = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  return (
    <div className="bar" style={{ "--c": `var(--${color})` } as CSSProperties}>
      <i style={{ transform: `scaleX(${share})` }} />
    </div>
  );
}

/** Previous / Today / Next, stepping the selected day by a week. */
export function WeekArrows({ day, today, onMove, onToday }: { day: string; today: string; onMove: (days: number) => void; onToday: () => void }) {
  return (
    <div className="row">
      <button type="button" className="btn ico" onClick={() => onMove(-7)} aria-label="Previous week">
        ‹
      </button>
      {day !== today && (
        <button type="button" className="btn" onClick={onToday}>
          Today
        </button>
      )}
      <button type="button" className="btn ico" onClick={() => onMove(7)} aria-label="Next week">
        ›
      </button>
    </div>
  );
}

/**
 * A number that saves when you leave the field or press Enter, not on every keystroke. Clearing it
 * saves null; out-of-range values show the browser's own message and aren't saved.
 */
export function NumberInput({
  id,
  value,
  onSave,
  ...rest
}: {
  id?: string;
  value: number;
  onSave: (value: number | null) => void;
  min: number;
  max: number;
  step?: number;
  placeholder?: string;
  "aria-label"?: string;
}) {
  return (
    <input
      // Remounts when the stored value changes elsewhere (another day, another device).
      key={value}
      id={id}
      type="number"
      inputMode={rest.step ? "decimal" : "numeric"}
      defaultValue={value || ""}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
      }}
      onBlur={(e) => {
        const el = e.currentTarget;
        if (!el.checkValidity()) {
          el.reportValidity();
          return;
        }
        const next = el.value === "" ? null : Number(el.value);
        if ((next ?? 0) !== value) onSave(next);
      }}
      {...rest}
    />
  );
}
