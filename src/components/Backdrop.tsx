import { useEffect, useRef } from "react";
import type { CSSProperties } from "react";
import { prefersCalm } from "../lib/confetti";
import { Shape } from "./Shape";

const COLORS = ["var(--red)", "var(--blue)", "var(--yel)"];

/** shape, left %, top %, size px, colour, drift seconds */
const PIECES = [
  ["A", -6, 8, 240, 0, 16],
  ["B", 82, 4, 210, 1, 22],
  ["C", 58, 30, 170, 2, 18],
  ["K", 88, 48, 230, 0, 26],
  ["D", -4, 56, 150, 1, 20],
  ["Z", 30, 70, 240, 2, 24],
  ["E", 70, 80, 170, 0, 19],
  ["A", 44, 2, 110, 1, 15],
  ["B", 14, 88, 150, 2, 21],
  ["C", 26, 36, 130, 0, 23],
] as const;

/** Drifting shapes behind every screen, nudged by scrolling and (on a PC) the mouse. */
export function Backdrop() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (prefersCalm()) return;
    const style = ref.current!.style;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      style.setProperty("--mx", (e.clientX / innerWidth - 0.5).toFixed(3));
      style.setProperty("--my", (e.clientY / innerHeight - 0.5).toFixed(3));
    };
    const onScroll = () => style.setProperty("--sy", (-scrollY / 500).toFixed(3));
    addEventListener("pointermove", onMove, { passive: true });
    addEventListener("scroll", onScroll, { passive: true });
    return () => {
      removeEventListener("pointermove", onMove);
      removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    <div id="bg" ref={ref} aria-hidden="true">
      {PIECES.map(([shape, left, top, size, color, seconds], i) => (
        <div
          key={i}
          style={
            {
              left: `${left}%`,
              top: `${top}%`,
              width: `clamp(${Math.floor(size * 0.55)}px, ${Math.floor(size / 9)}vw, ${size}px)`,
              color: COLORS[color],
              "--d": (i % 2 ? -1 : 1) * (10 + i * 4),
              "--t": `${seconds}s`,
            } as CSSProperties
          }
        >
          <Shape id={shape} />
        </div>
      ))}
    </div>
  );
}
