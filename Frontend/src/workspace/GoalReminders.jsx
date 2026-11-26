import { CalendarClock } from "lucide-react";
import PropTypes from "prop-types";
import { Link, useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import { calendarDay, deadlineLabel, goalReminders } from "../lib/preparation.js";
import { formatTargetDate } from "../lib/goalMetrics.js";
import { Badge, Panel } from "./WorkspaceUi.jsx";

export default function GoalReminders({ goals, limit }) {
  const [today, setToday] = useState(calendarDay);
  const { pathname } = useLocation();
  useEffect(() => {
    const refresh = () => setToday(calendarDay());
    const timer = setInterval(refresh, 60_000);
    window.addEventListener("focus", refresh);
    return () => { clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, []);
  const reminders = goalReminders(goals, today);
  return <Panel title="Goal reminders" description="Open goals due within seven days and high-priority goals due within two weeks.">
    {reminders.length ? <>
      <ul className="pp-work-list pp-reminder-list">{reminders.slice(0, limit).map((goal) => <li key={goal._id}>
        <Link className="pp-item-link" to={`/goals#goal-${goal._id}`} onClick={() => {
          if (pathname === "/goals") document.getElementById(`goal-${goal._id}`)?.scrollIntoView({ block: "center" });
        }}><CalendarClock size={18} aria-hidden="true" /><span><strong>{goal.text}</strong><small>{formatTargetDate(goal.targetDate)} · {goal.priority} priority · {goal.status}</small></span></Link>
        <div className="pp-badges">
          {goal.status === "In Progress" && goal.days <= 7 && goal.progress?.current === 0 && <Badge tone="warning">No progress logged</Badge>}
          <Badge tone={goal.days < 0 ? "error" : goal.days <= 3 ? "warning" : "accent"}>{deadlineLabel(goal.days)}</Badge>
        </div>
      </li>)}</ul>
      {limit && reminders.length > limit && <Link className="pp-item-link" to="/goals">View all {reminders.length} goal reminders</Link>}
    </> : <p className="pp-muted">No upcoming or overdue goal reminders.</p>}
  </Panel>;
}
GoalReminders.propTypes = { goals: PropTypes.arrayOf(PropTypes.object).isRequired, limit: PropTypes.number };
