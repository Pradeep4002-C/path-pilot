import { useEffect } from "react";
import { Archive, ArrowRight, CalendarDays, CircleCheck, Compass, FileText, Flag, Gauge, MessageSquare, Target, UsersRound, Video } from "lucide-react";
import { Link } from "react-router-dom";
import { Button, ButtonLink, Feedback } from "../public-site/Primitives.jsx";
import { Badge, EmptyState, LoadingState, Page, PageHeading, Panel, Progress } from "../workspace/WorkspaceUi.jsx";
import { formatTargetDate, goalCounts, progressPercent } from "../lib/goalMetrics.js";
import { useAuthStore } from "../store/useAuthStore.js";
import { GoalComparison, GoalStatusChart } from "../workspace/GoalAnalytics.jsx";
import GoalReminders from "../workspace/GoalReminders.jsx";
import Avatar from "../components/Avatar.jsx";
import { usePreparationStore } from "../store/usePreparationStore.js";
import useGoalsStore from "../store/useGoalsStore.js";

const shortcuts = [
  [FileText, "/resume", "Resume Studio", "Work on your draft or export a PDF", "violet"],
  [MessageSquare, "/community", "Community", "Ask a question or share what you learned", "amber"],
  [UsersRound, "/interviews", "Interview prep", "Review practice prompts and feedback", "blue"],
  [Video, "/videocall", "Video calls", "Open a room for peer practice", "teal"],
];

export default function UserPage() {
  const user = useAuthStore((state) => state.authUser);
  const name = user?.fullName?.trim();
  const today = new Date();
  const { goals, isLoading, error, fetchGoals } = useGoalsStore();
  const { practice, applicationSummary, loadPractice, loadApplicationSummary } = usePreparationStore();
  useEffect(() => { void loadPractice(true); void loadApplicationSummary(true); }, [loadPractice, loadApplicationSummary]);
  useEffect(() => { fetchGoals(); }, [fetchGoals]);

  const { activeGoals, totalGoals, completedGoals, completionRate } = goalCounts(goals);
  const priorities = { High: 3, Medium: 2, Low: 1 };
  const next = goals.filter(({ status }) => ["Not Started", "In Progress"].includes(status))
    .sort((a, b) => priorities[b.priority] - priorities[a.priority] ||
      (a.targetDate || "9999").localeCompare(b.targetDate || "9999"))[0];
  const recent = [...goals].sort((a, b) => (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt)).slice(0, 4);

  return <Page className="pp-dashboard">
    <div className="pp-dashboard-intro">
      <div>
        <PageHeading icon={Compass} label="Workspace" title={name ? `Welcome, ${name}` : "Your dashboard"}>
          See your placement preparation progress and choose what to work on next.
        </PageHeading>
        <div className="pp-dashboard-person">
          <Link to="/profile" aria-label="Open your profile"><Avatar person={user} /></Link>
          <p className="pp-row pp-work-date"><CalendarDays size={17} aria-hidden="true" /><time dateTime={today.toISOString()}>{today.toLocaleDateString(undefined, { dateStyle: "full" })}</time></p>
        </div>
        <ButtonLink to="/goals" className="pp-gradient-action"><Target size={17} aria-hidden="true" /> Manage goals</ButtonLink>
      </div>
      {next && <section className="pp-dashboard-priority" aria-labelledby="dashboard-priority">
        <header><h2 id="dashboard-priority"><Flag size={17} aria-hidden="true" /> Next priority</h2>
          <Badge tone="accent">{next.priority} priority</Badge></header>
        <div className="pp-wrap"><Link className="pp-priority-link" to={`/goals#goal-${next._id}`}><strong>{next.text}</strong><ArrowRight size={17} aria-hidden="true" /></Link>
          <div className="pp-progress-meta"><span>{next.category}</span><span>{next.progress.current} / {next.progress.target} {next.progress.unit}</span></div>
          <Progress value={progressPercent(next.progress)} label={`Progress for ${next.text}`} />
          {next.targetDate && <p className="pp-muted">Due {formatTargetDate(next.targetDate)}</p>}
        </div>
      </section>}
    </div>
    {error && <div className="pp-toolbar"><Feedback>{error}</Feedback><Button variant="secondary" onClick={fetchGoals}>Retry</Button></div>}
    {isLoading && !goals.length ? <LoadingState>Loading your goals…</LoadingState> : (goals.length > 0 || !error) && <>
      <dl className="pp-work-metrics pp-dashboard-metrics" aria-label="Goal overview">
        {[["Active goals", activeGoals, Target, "blue"], ["Completed", completedGoals, CircleCheck, "teal"],
          ["Archived", goals.length - totalGoals, Archive, "neutral"], ["Completion rate", `${Math.round(completionRate)}%`, Gauge, "violet"]]
          .map(([label, value, Icon, accent]) => <div className="pp-metric" key={label} data-accent={accent}>
            <dt><Icon size={16} aria-hidden="true" />{label}</dt><dd><strong>{value}</strong></dd></div>)}
      </dl>
    </>}
    <div className="pp-work-grid pp-dashboard-grid">
      <div className="pp-stack">
        {!isLoading && !error && !goals.length && <EmptyState icon={Flag} title="Set your first goal" action={<ButtonLink to="/goals">Go to goals</ButtonLink>}>Use a measurable goal to track a skill, project or interview preparation task.</EmptyState>}
        {!isLoading && !error && <GoalReminders goals={goals} limit={4} />}
        {goals.length > 0 && <Panel title="Recent goal activity" actions={<ButtonLink variant="quiet" to="/goals">View goals <ArrowRight size={15} aria-hidden="true" /></ButtonLink>}>
          <ul className="pp-work-list">{recent.map((goal) => <li key={goal._id} className="pp-activity-row">
            <div><strong>{goal.text}</strong><p className="pp-muted">{formatTargetDate(goal.updatedAt || goal.createdAt)}</p></div>
            <Badge tone={goal.status === "Completed" ? "success" : "neutral"}>{goal.status}</Badge>
          </li>)}</ul>
        </Panel>}
      </div>
      <div className="pp-stack"><Panel title="Placement preparation" actions={<ButtonLink to="/readiness" variant="quiet">Readiness analytics</ButtonLink>}>
        <ul className="pp-work-list">
          <li><Link className="pp-item-link" to="/interviews/questions"><UsersRound size={18} aria-hidden="true" /><span><strong>Interview question bank</strong><small>{practice.data ? `${practice.data.filter((row) => row.practiced).length} marked practiced` : "Open practice questions"}</small></span></Link></li>
          <li><Link className="pp-item-link" to="/applications"><FileText size={18} aria-hidden="true" /><span><strong>Application tracker</strong><small>{applicationSummary.data ? `${applicationSummary.data.total} tracked applications` : "Open application tracker"}</small></span></Link></li>
        </ul>
      </Panel><Panel title="Quick access"><ul className="pp-work-list pp-dashboard-links">
        {shortcuts.filter(([, path]) => user?.eligibility?.collaboration || !["/community", "/videocall"].includes(path)).map(([Icon, path, title, description, accent]) => <li key={path} data-accent={accent}><Link className="pp-item-link" to={path}>
          <span className="pp-dashboard-link-icon"><Icon size={18} aria-hidden="true" /></span><span><strong>{title}</strong><small>{description}</small></span>
        </Link></li>)}
      </ul></Panel></div>
    </div>
    {goals.length > 0 && <div className="pp-goal-analysis"><GoalStatusChart goals={goals} /><GoalComparison goals={goals} /></div>}
  </Page>;
}
