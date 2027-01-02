import { Logo } from "./Logo";
import type { Screen } from "../lib/screens";

const TABS: [Screen, string][] = [
  ["today", "Today"],
  ["workouts", "Workouts"],
  ["meals", "Meals"],
  ["progress", "Progress"],
  ["goals", "Goals"],
];

export function Header({ screen, streak }: { screen: Screen; streak: number }) {
  return (
    <header>
      <Logo />
      <nav aria-label="Sections">
        {TABS.map(([id, label]) => (
          <a key={id} href={`#${id}`} aria-current={id === screen ? "page" : undefined}>
            {label}
          </a>
        ))}
      </nav>
      <a className="pill num" href="#goals">
        {streak} day streak
      </a>
      <a className="gear" href="#settings" aria-label="Settings" aria-current={screen === "settings" ? "page" : undefined}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
          <path d="M4 7h9m5 0h2M4 17h2m5 0h9" />
          <circle cx="15.5" cy="7" r="2.5" />
          <circle cx="8.5" cy="17" r="2.5" />
        </svg>
      </a>
    </header>
  );
}
