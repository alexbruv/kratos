import type { TimerRun } from "../components/SessionTimer";
import { Shape } from "../components/Shape";
import { describeSession } from "../lib/plan";
import { EXERCISES, PROGRESSION, SESSIONS } from "../lib/planData";
import type { SessionId } from "../lib/planData";

export function Workouts({ week, onStart }: { week: number; onStart: (run: TimerRun) => void }) {
  return (
    <>
      <h1>Five sessions, one 16 kg bell</h1>
      <p className="lead">
        Do four a day, at least an hour apart. Work at about 7 out of 10 and stop each set with 2–3 good reps left. Stop any
        exercise that causes sharp pain.
      </p>
      <div className="tiles wide">
        {(Object.keys(SESSIONS) as SessionId[]).map((id) => (
          <article key={id} className={`tile ${id}`}>
            <span className="sh">
              <Shape id={id} />
            </span>
            <span className="s" style={{ marginRight: 84 }}>{SESSIONS[id].f}</span>
            <h3>{SESSIONS[id].n}</h3>
            <p className="s">{describeSession(id, week)}</p>
            <div className="row">
              <button type="button" className="btn" onClick={() => onStart({ session: id, slot: null, week })}>
                Start timer
              </button>
            </div>
          </article>
        ))}
      </div>
      <section className="two">
        <div>
          <h2>How to do each exercise</h2>
          <p className="m sub">Learn the hip hinge first. The swing and the row depend on it.</p>
          {Object.entries(EXERCISES).map(([key, [name, steps, focus, avoid, scale]]) => (
            <details key={key}>
              <summary>{name}</summary>
              <div className="in">
                <ol>
                  {steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
                <p>
                  <b>Focus:</b> {focus}
                </p>
                <p>
                  <b>Avoid:</b> {avoid}
                </p>
                {scale && <p>{scale}</p>}
              </div>
            </details>
          ))}
        </div>
        <div>
          <h2>How it builds</h2>
          <p className="m sub">You are in week {week}. The timer uses the right swing count for the week.</p>
          {PROGRESSION.map(([from, to, title, detail]) => (
            <div key={from} className={`li${week >= from && week <= to ? " now" : ""}`}>
              <div>
                <b>
                  {from === to ? `Week ${from}` : `Weeks ${from}–${to}`}: {title}
                </b>
                <br />
                <span className="s">{detail}</span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
