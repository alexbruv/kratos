import type { TimerRun } from "../components/SessionTimer";
import { Shape } from "../components/Shape";
import { describeSession } from "../lib/plan";
import { AWAY_VERSION, EXERCISES, PROGRESSION, SESSIONS } from "../lib/planData";
import type { HomeSessionId, SessionId } from "../lib/planData";

const HOME = Object.keys(AWAY_VERSION) as HomeSessionId[];
const AWAY = Object.values(AWAY_VERSION);

function SessionTiles({ ids, week, onStart }: { ids: readonly SessionId[]; week: number; onStart: (run: TimerRun) => void }) {
  return (
    <div className="tiles" style={{ marginTop: 16 }}>
      {ids.map((id) => {
        const { n, f, shape } = SESSIONS[id];
        return (
          <article key={id} className={`tile ${shape}`}>
            <span className="sh">
              <Shape id={shape} />
            </span>
            <span className="s" style={{ marginRight: 84 }}>{f}</span>
            <h3>{n}</h3>
            <p className="s">{describeSession(id, week)}</p>
            <div className="row">
              <button type="button" className="btn" onClick={() => onStart({ session: id, slot: null, week })}>
                Start timer
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
}

export function Workouts({ week, onStart }: { week: number; onStart: (run: TimerRun) => void }) {
  return (
    <>
      <h1>Two ten-minute sessions a day</h1>
      <p className="lead">
        Each is an AMRAP: as many rounds as possible before the clock runs out, resting only when you need to. Leave at least an hour between them. Work at about 7 out of 10 and stop each set with 2–3 good reps left. Stop any
        exercise that causes sharp pain.
      </p>
      <section>
        <h2>At home, one 16 kg bell</h2>
        <SessionTiles ids={HOME} week={week} onStart={onStart} />
      </section>
      <section>
        <h2>No kettlebell</h2>
        <p className="m sub">
          A match for each session, with nothing but floor space. Choose “No kettlebell” on Today and they replace that day’s
          plan.
        </p>
        <SessionTiles ids={AWAY} week={week} onStart={onStart} />
      </section>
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
          <p className="m sub">You are in week {week}.</p>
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
