import { useState } from "react";
import { BadgeIcon } from "../components/BadgeIcon";
import { RewardForm } from "../components/RewardForm";
import { Bar } from "../components/ui";
import { formatDay, plural } from "../lib/format";
import { milestonesForMetric, milestoneTitle, nextMilestone } from "../lib/milestones";
import { toDateStr } from "../lib/dates";
import type { Milestone, MilestoneMetric } from "../lib/types";
import { FREEZE_BANK_CAP, PERFECT_WEEK_CHECKINS_REQUIRED } from "../lib/types";
import type { useAppState } from "../lib/useAppState";

type App = ReturnType<typeof useAppState>;

export function Goals({ app }: { app: App }) {
  const next = nextMilestone(app.milestones, app.currentStreakDays);
  return (
    <>
      <h1>{next ? `${plural(next.days - app.currentStreakDays, "day")} to ${milestoneTitle(next)}` : `${plural(app.currentStreakDays, "day")} and counting`}</h1>
      <p className="lead">
        One session a day keeps the streak going. Every week has two gimme days off, and training{" "}
        {PERFECT_WEEK_CHECKINS_REQUIRED} days in a week banks a freeze for a day you miss. You have {app.freezeBank} of{" "}
        {FREEZE_BANK_CAP} freezes.
      </p>
      <section className="two" style={{ marginTop: 30 }}>
        <GoalList app={app} metric="streak" title="Streak" unit="day" value={app.currentStreakDays} color="red" placeholder="730" />
        <GoalList
          app={app}
          metric="extraWorkouts"
          title="Extra workouts"
          unit="extra workout"
          value={app.totalExtraWorkouts}
          color="blue"
          placeholder="50"
        />
      </section>
    </>
  );
}

function GoalList({
  app,
  metric,
  title,
  unit,
  value,
  color,
  placeholder,
}: {
  app: App;
  metric: MilestoneMetric;
  title: string;
  unit: string;
  value: number;
  color: "red" | "blue";
  placeholder: string;
}) {
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const goals = milestonesForMetric(app.milestones, metric);
  const next = nextMilestone(app.milestones, value, metric);
  const thresholdLabel = metric === "streak" ? "Days in a row" : "Extra workouts";

  return (
    <div>
      <div className="row sp">
        <h2>{title}</h2>
        <button type="button" className="btn" onClick={() => setAdding(!adding)} aria-expanded={adding}>
          Add a reward
        </button>
      </div>
      <p style={{ margin: "12px 0 8px" }}>
        <b className="big num">{value}</b> <span className="m">{next ? `of ${plural(next.days, unit)}` : value === 1 ? unit : `${unit}s`}</span>
      </p>
      <Bar value={value} max={next?.days ?? Math.max(1, value)} color={color} />
      {adding && (
        <RewardForm
          submitLabel="Add reward"
          thresholdLabel={thresholdLabel}
          thresholdPlaceholder={placeholder}
          onCancel={() => setAdding(false)}
          onSubmit={(v) => {
            app.addCustomReward(v.days, v.title, v.note || undefined, metric);
            setAdding(false);
          }}
        />
      )}
      <div style={{ marginTop: 14 }}>
        {!goals.length && !adding && (
          <p className="m">No rewards yet. Add one for going past the plan, like a treat at 10 extra workouts.</p>
        )}
        {goals.map((goal, i) =>
          editingId === goal.id ? (
            <RewardForm
              key={goal.id}
              submitLabel="Save"
              thresholdLabel={thresholdLabel}
              initial={{ days: goal.days, title: milestoneTitle(goal), note: goal.note ?? "" }}
              onCancel={() => setEditingId(null)}
              onSubmit={(v) => {
                app.editReward(goal.id, v);
                setEditingId(null);
              }}
            />
          ) : (
            <GoalRow
              key={goal.id}
              goal={goal}
              unit={unit}
              colorIndex={i % 4}
              onEdit={() => setEditingId(goal.id)}
              onDelete={() => app.deleteReward(goal.id)}
            />
          ),
        )}
      </div>
    </div>
  );
}

function GoalRow({
  goal,
  unit,
  colorIndex,
  onEdit,
  onDelete,
}: {
  goal: Milestone;
  unit: string;
  colorIndex: number;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const title = milestoneTitle(goal);
  return (
    <div className="li goal">
      <span className={`badge${goal.unlockedAt ? ` c${colorIndex}` : ""}`}>
        {goal.source === "builtin" ? <BadgeIcon icon={goal.badgeIcon} /> : goal.days}
      </span>
      <div>
        <h3>{title}</h3>
        <p className="m s">
          {plural(goal.days, unit)}
          {goal.unlockedAt && `, reached ${formatDay(toDateStr(new Date(goal.unlockedAt)))}`}
        </p>
        {goal.note && <p className="s">{goal.note}</p>}
      </div>
      <span className="row">
        {confirming ? (
          <>
            <button type="button" className="link" onClick={() => setConfirming(false)}>
              Keep
            </button>
            <button type="button" className="link danger" onClick={onDelete} aria-label={`Yes, delete ${title}`}>
              Yes, delete
            </button>
          </>
        ) : (
          <>
            <button type="button" className="link" onClick={onEdit} aria-label={`Edit ${title}`}>
              Edit
            </button>
            <button type="button" className="link danger" onClick={() => setConfirming(true)} aria-label={`Delete ${title}`}>
              Delete
            </button>
          </>
        )}
      </span>
    </div>
  );
}
