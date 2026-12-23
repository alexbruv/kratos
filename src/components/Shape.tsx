import type { SessionId } from "../lib/planData";
import { SHAPE_PATHS } from "../lib/shapes";

export function Shape({ id }: { id: SessionId | "K" | "Z" }) {
  return (
    <svg viewBox="0 0 100 100" fill="currentColor" aria-hidden="true">
      <path fillRule="evenodd" d={SHAPE_PATHS[id]} />
    </svg>
  );
}

export function TickIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m5 13 5 5L19 7" />
    </svg>
  );
}
