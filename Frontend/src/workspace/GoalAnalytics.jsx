import PropTypes from "prop-types";
import { Panel } from "./WorkspaceUi.jsx";
import { progressPercent } from "../lib/goalMetrics.js";

const statusLabels = ["Completed", "In Progress", "Not Started", "Archived"];
const palette = ["--pp-success", "--pp-accent", "--pp-warning", "--pp-muted"];

export function GoalStatusChart({ goals }) {
  const counts = statusLabels.map((status) => goals.filter((goal) => goal.status === status).length);
  let previous = 0;
  const bands = counts.map((count, index) => {
    const start = previous;
    previous += count / (goals.length || 1) * 100;
    return `var(${palette[index]}) ${start}% ${previous}%`;
  });
  return <Panel title="Goal status" description="Distribution across all your goals.">
    <div className="pp-chart-split">
      <div className="pp-donut" style={goals.length ? { background: `conic-gradient(${bands.join(",")})` } : undefined} aria-hidden="true">
        <span><strong>{goals.length}</strong> {goals.length === 1 ? "goal" : "goals"}</span>
      </div>
      <ul className="pp-chart-legend" aria-label="Goal status counts">{statusLabels.map((status, index) =>
        <li key={status}><i style={{ backgroundColor: `var(${palette[index]})` }} aria-hidden="true" /><span>{status}</span><strong>{counts[index]}</strong></li>)}</ul>
    </div>
  </Panel>;
}
const goalType = PropTypes.shape({ _id: PropTypes.string, text: PropTypes.string, status: PropTypes.string, progress: PropTypes.object });
GoalStatusChart.propTypes = { goals: PropTypes.arrayOf(goalType).isRequired };

export function GoalComparison({ goals }) {
  return <Panel title="Progress by goal" description="Compare progress as a percentage of each goal’s own target.">
    {goals.length ? <>
      <div className="pp-chart-axis" aria-hidden="true"><span>0%</span><span>25%</span><span>50%</span><span>75%</span><span>100%</span></div>
      <ul className="pp-goal-chart" aria-label="Percentage of target reached by goal" tabIndex={0}>{goals.map((goal) => {
        const percent = Math.round(progressPercent(goal.progress));
        return <li key={goal._id}><div><span>{goal.text}</span><strong>{percent}%</strong></div>
          <div className="pp-goal-chart-track" aria-hidden="true"><i className="pp-progress-fill" style={{ "--pp-progress-fraction": percent / 100 }} /></div>
        </li>;
      })}</ul>
    </> : <p className="pp-muted">No goals match this view.</p>}
  </Panel>;
}
GoalComparison.propTypes = { goals: PropTypes.arrayOf(goalType).isRequired };
