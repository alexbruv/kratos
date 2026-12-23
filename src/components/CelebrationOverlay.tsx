import { useEffect, useRef } from "react";
import { pop } from "../lib/confetti";
import { plural } from "../lib/format";
import { milestoneMetric, milestoneTitle } from "../lib/milestones";
import type { Milestone } from "../lib/types";
import { BadgeIcon } from "./BadgeIcon";
import { Shape } from "./Shape";

export function CelebrationOverlay({ milestone, onDismiss }: { milestone: Milestone; onDismiss: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    pop(innerWidth / 2, innerHeight / 2, true);
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className="C"
      aria-label="Goal reached"
      onCancel={(e) => {
        e.preventDefault();
        onDismiss();
      }}
    >
      <div className="tm">
        <div className="mid unlocked">
          {milestone.source === "builtin" ? <BadgeIcon icon={milestone.badgeIcon} /> : <Shape id="K" />}
          <h2>{milestoneTitle(milestone)}</h2>
          <p>{plural(milestone.days, milestoneMetric(milestone) === "extraWorkouts" ? "extra workout" : "day")}{milestoneMetric(milestone) === "streak" && " in a row"}</p>
          {milestone.note && <p>{milestone.note}</p>}
          <button type="button" className="btn go" onClick={onDismiss}>
            Keep going
          </button>
        </div>
      </div>
    </dialog>
  );
}
