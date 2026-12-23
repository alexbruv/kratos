import { useEffect, useRef, useState } from "react";
import { addDaysStr, daysBetween } from "../lib/dates";
import { formatDay } from "../lib/format";
import type { PlanSettings } from "../lib/plan";
import { dayDoc, loggedDates, planNumber } from "../lib/planLog";
import type { PlanLog } from "../lib/planLog";

const H = 300;
const LEFT = 38;
const RIGHT = 16;
const TOP = 12;
const BOTTOM = 34;

export function WeightChart({ log, settings }: { log: PlanLog; settings: PlanSettings }) {
  const ref = useRef<SVGSVGElement>(null);
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);

  const { start, startWeight, goalWeight } = settings;
  const points = loggedDates(log)
    .map((date) => ({ date, week: daysBetween(start, date) / 7, kg: planNumber(log, dayDoc(date), "kg") }))
    .filter((p) => p.kg > 0 && p.week >= 0);

  const weeks = Math.max(16, ...points.map((p) => p.week + 1));
  const weights = [startWeight, goalWeight, ...points.map((p) => p.kg)].filter(Boolean);
  const low = Math.floor(Math.min(...weights) - 1);
  const high = Math.ceil(Math.max(...weights) + 1);
  const x = (week: number) => LEFT + (week / weeks) * (width - LEFT - RIGHT);
  const y = (kg: number) => TOP + ((high - kg) / (high - low)) * (H - TOP - BOTTOM);

  const step = high - low > 28 ? 10 : high - low > 14 ? 4 : 2;
  const gridlines: number[] = [];
  for (let kg = Math.ceil(low / step) * step; kg <= high; kg += step) gridlines.push(kg);
  const weekMarks: number[] = [];
  for (let w = 0; w <= weeks; w += weeks > 32 ? 8 : 4) weekMarks.push(w);

  // The band spans losing 0.75 kg a week (fast edge) to 0.5 kg a week (slow edge).
  const toLose = startWeight && goalWeight ? Math.max(0, startWeight - goalWeight) : 0;
  const edge = (rate: number) => {
    const w = Math.min(weeks, toLose / rate);
    return `${x(w)} ${y(startWeight - w * rate)}`;
  };

  const shown = active === null ? undefined : points[active];

  function pick(clientX: number) {
    if (!points.length) return;
    const at = clientX - ref.current!.getBoundingClientRect().left;
    let best = 0;
    points.forEach((p, i) => {
      if (Math.abs(x(p.week) - at) < Math.abs(x(points[best].week) - at)) best = i;
    });
    setActive(best);
  }

  return (
    <>
      <p className="s num" style={{ minHeight: "1.5em" }} aria-live="polite">
        {shown ? (
          <>
            <b>{shown.kg} kg</b> <span className="m">on {formatDay(shown.date, { weekday: "short", day: "numeric", month: "short" })}</span>
          </>
        ) : (
          <span className="m">{points.length ? "Tap or hover the chart to read a weigh-in." : "Your weigh-ins will show up here."}</span>
        )}
      </p>
      <svg
        ref={ref}
        className="chart"
        viewBox={`0 0 ${width || 1} ${H}`}
        fontSize="14"
        fill="var(--mute)"
        role="img"
        aria-label={`Weight from ${formatDay(start)} to ${formatDay(addDaysStr(start, Math.ceil(weeks * 7)))} against the planned range`}
        onPointerMove={(e) => pick(e.clientX)}
        onPointerDown={(e) => pick(e.clientX)}
        onPointerLeave={(e) => {
          if (e.pointerType === "mouse") setActive(null);
        }}
      >
        {width > 0 && (
          <>
            {gridlines.map((kg) => (
              <g key={kg}>
                <path d={`M${LEFT} ${y(kg)}H${width - RIGHT}`} stroke="var(--line)" />
                <text x={LEFT - 8} y={y(kg) + 5} textAnchor="end">
                  {kg}
                </text>
              </g>
            ))}
            {weekMarks.map((w) => (
              <text key={w} x={x(w)} y={H - 8} textAnchor={w === 0 ? "start" : w >= weeks ? "end" : "middle"}>
                {w ? `Wk ${w}` : "Start"}
              </text>
            ))}
            {toLose > 0 && (
              <path d={`M${x(0)} ${y(startWeight)}L${edge(0.75)}L${edge(0.5)}z`} fill="var(--yel)" opacity="0.75" />
            )}
            {goalWeight > 0 && (
              <>
                <path d={`M${LEFT} ${y(goalWeight)}H${width - RIGHT}`} stroke="var(--red)" strokeWidth="3" />
                <text x={LEFT + 6} y={y(goalWeight) - 8} fill="var(--ink)" fontWeight="600">
                  Goal {goalWeight} kg
                </text>
              </>
            )}
            {shown && <path d={`M${x(shown.week)} ${TOP}V${H - BOTTOM}`} stroke="var(--mute)" />}
            {points.length > 1 && (
              <path
                d={`M${points.map((p) => `${x(p.week)} ${y(p.kg)}`).join("L")}`}
                fill="none"
                stroke="var(--blue)"
                strokeWidth="3"
                strokeLinejoin="round"
              />
            )}
            {points.map((p, i) => (
              <circle
                key={p.date}
                cx={x(p.week)}
                cy={y(p.kg)}
                r={i === active ? 8 : 6}
                fill="var(--blue)"
                stroke="var(--bg)"
                strokeWidth="2"
              />
            ))}
            {!points.length && startWeight > 0 && (
              <circle cx={x(0)} cy={y(startWeight)} r="8" fill="var(--blue)" />
            )}
          </>
        )}
      </svg>
      <p className="m s">
        {toLose > 0 && "Yellow band: losing 0.5–0.75 kg a week. "}Blue dots: your weigh-ins.
      </p>
      {points.length > 0 && (
        <details>
          <summary>Every weigh-in</summary>
          <div className="in num">
            {[...points].reverse().map((p) => (
              <div className="li" key={p.date}>
                <div>{formatDay(p.date, { weekday: "short", day: "numeric", month: "long" })}</div>
                <b>{p.kg} kg</b>
              </div>
            ))}
          </div>
        </details>
      )}
    </>
  );
}
