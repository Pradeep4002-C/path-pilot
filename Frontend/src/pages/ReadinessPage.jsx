import { useEffect, useState } from "react";
import { Activity, ArrowRight, CalendarClock, Check, Circle } from "lucide-react";
import { Link } from "react-router-dom";
import { Button, ButtonLink, Feedback } from "../public-site/Primitives.jsx";
import { Badge, LoadingState, Page, PageHeading, Panel, Progress } from "../workspace/WorkspaceUi.jsx";
import { GoalStatusChart } from "../workspace/GoalAnalytics.jsx";
import GoalReminders from "../workspace/GoalReminders.jsx";
import { readResumeDraft } from "../lib/resumeDraft.js";
import { calendarDay, daysUntil, deadlineLabel, practiceCoverage, resumeCompleteness } from "../lib/preparation.js";
import { formatTargetDate, goalCounts } from "../lib/goalMetrics.js";
import { axiosInstance, requestError } from "../lib/axios.js";
import { useAuthStore } from "../store/useAuthStore.js";
import useGoalsStore from "../store/useGoalsStore.js";
import { usePreparationStore } from "../store/usePreparationStore.js";

const stageOrder = ["Saved", "Applied", "Assessment", "Interview", "Offer received", "Accepted", "Rejected", "Withdrawn"];
export default function ReadinessPage() {
  const userId = useAuthStore((state) => state.authUser?._id);
  const { goals, isLoading, fetchGoals, error: goalsError } = useGoalsStore();
  const { catalog, practice, applicationSummary, loadCatalog, loadPractice, loadApplicationSummary } = usePreparationStore();
  const [resume, setResume] = useState(null);
  const [resumeError, setResumeError] = useState(false);
  const [deadlines, setDeadlines] = useState(null);
  const [deadlineError, setDeadlineError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const today = calendarDay();

  useEffect(() => {
    void fetchGoals(); void loadCatalog(); void loadPractice(true); void loadApplicationSummary(true);
  }, [fetchGoals, loadCatalog, loadPractice, loadApplicationSummary, refresh]);
  useEffect(() => {
    try { setResume(readResumeDraft(localStorage, userId)?.data ?? null); setResumeError(false); }
    catch { setResumeError(true); }
  }, [userId]);
  useEffect(() => {
    const controller = new AbortController();
    axiosInstance.get("/applications/deadlines", { params: { today }, signal: controller.signal })
      .then(({ data }) => { setDeadlines(data); setDeadlineError(""); })
      .catch((error) => { if (!controller.signal.aborted) setDeadlineError(requestError(error, "Could not load application deadlines")); });
    return () => controller.abort();
  }, [today, refresh]);

  const totals = goalCounts(goals);
  const practiceGroups = catalog.data && practice.data ? practiceCoverage(catalog.data.questions, practice.data) : [];
  const totalsPractice = practiceGroups.reduce((sum, group) => sum + group.practiced, 0);
  const checklist = resumeCompleteness(resume);
  const pipeline = applicationSummary.data;
  const next = [...(deadlines?.deadlines.rows || []).map((item) => ({ ...item, date: item.deadline, type: "Application deadline" })),
    ...(deadlines?.next.rows || []).map((item) => ({ ...item, date: item.nextEventOn, type: "Interview or assessment" }))]
    .sort((a, b) => a.date.localeCompare(b.date)).slice(0, 8);
  const countDates = (overdue) => [...(deadlines?.deadlines.totals || []), ...(deadlines?.next.totals || [])]
    .filter((row) => row._id === overdue).reduce((sum, row) => sum + row.count, 0);
  const error = goalsError || catalog.error || practice.error || applicationSummary.error || deadlineError;

  return <Page className="pp-readiness-page">
    <PageHeading className="pp-feature-heading pp-tone-teal" icon={Activity} label="Preparation analytics" title="Placement readiness">
      See what you have worked on across goals, your resume, interview practice, and your applications.
    </PageHeading>
    {error && <div className="pp-row"><Feedback>{error}</Feedback><Button variant="secondary" onClick={() => setRefresh((value) => value + 1)}>Retry analytics</Button></div>}
    {deadlines && countDates(true) > 0 ? <Panel title="Review overdue dates" className="pp-readiness-action" actions={<ButtonLink to="/applications" variant="secondary">Review applications</ButtonLink>}>
      <p className="pp-muted">Update the status or next date for applications with overdue milestones.</p>
    </Panel> : (!resumeError && (!checklist || checklist.some(([, present]) => !present))) && <Panel title="Complete your resume basics" className="pp-readiness-action"
      actions={<ButtonLink to="/resume" variant="secondary">Open Resume Studio</ButtonLink>}>
      <p className="pp-muted">{checklist ? `Missing from your saved draft · ${checklist.filter(([, present]) => !present).map(([label]) => label).join(", ")}.` : "Save a browser draft to review your basic contact and content coverage."}</p>
    </Panel>}
    <dl className="pp-work-metrics pp-readiness-totals" aria-label="Readiness summary">
      {[["Completed goals", isLoading || goalsError ? "—" : `${totals.completedGoals} / ${totals.totalGoals}`],
        ["Resume basics", checklist ? `${checklist.filter(([, present]) => present).length} / ${checklist.length}` : "—"],
        ["Questions practiced", practiceGroups.length ? `${totalsPractice} / ${catalog.data.questions.length}` : "—"],
        ["Tracked applications", pipeline?.total ?? "—"]].map(([label, value]) =>
        <div className="pp-metric" key={label}><dt>{label}</dt><dd><strong>{value}</strong></dd></div>)}
    </dl>
    <div className="pp-readiness-grid">
      <div className="pp-stack">
        {isLoading ? <LoadingState>Loading goal progress…</LoadingState> : !goalsError && <GoalStatusChart goals={goals} />}
        <Panel title="Interview practice coverage" description="Questions you marked practiced divided by available questions in each category."
          actions={<ButtonLink to="/interviews/questions" variant="quiet">Question bank <ArrowRight size={15} aria-hidden="true" /></ButtonLink>}>
          {practiceGroups.length ? practiceGroups.map(({ category, total, practiced }) => <div className="pp-chart-row" key={category}>
            <div><span>{category}</span><strong>{practiced} / {total}</strong></div><Progress value={100 * practiced / total} label={`${category} practice coverage`} />
          </div>) : <p className="pp-muted">{practice.error || catalog.error ? "Practice data is unavailable." : catalog.data && practice.data ? "No practice categories are available yet." : "Loading practice coverage…"}</p>}
        </Panel>
      </div>
      <div className="pp-stack">
        <Panel title="Resume basics" description="Uses only the saved draft for this account in this browser."
          actions={<ButtonLink to="/resume" variant="quiet">Resume Studio <ArrowRight size={15} aria-hidden="true" /></ButtonLink>}>
          {checklist ? <ul className="pp-work-list">{checklist.map(([label, present]) => <li key={label} className="pp-row">
            {present ? <Check size={17} aria-hidden="true" /> : <Circle size={17} aria-hidden="true" />}<span>{label}</span>
            <Badge tone={present ? "success" : "neutral"}>{present ? "Present" : "Missing"}</Badge>
          </li>)}</ul> : <p className="pp-muted">{resumeError ? "The saved draft could not be read." : "Save a draft in Resume Studio to see basic document coverage."}</p>}
        </Panel>
        <Panel title="Application pipeline" description="Distribution of your manually recorded applications by stage."
          actions={<ButtonLink to="/applications" variant="quiet">Application tracker <ArrowRight size={15} aria-hidden="true" /></ButtonLink>}>
          {pipeline?.total ? stageOrder.map((stage) => <div className="pp-chart-row" data-stage={stage} key={stage}>
            <div><span className="pp-stage-label">{stage}</span><strong>{pipeline.stages[stage] || 0}</strong></div>
            <Progress value={100 * (pipeline.stages[stage] || 0) / pipeline.total} label={stage + " share of applications"} />
          </div>) : <p className="pp-muted">{pipeline ? "No applications tracked yet." : "Application totals are unavailable or loading."}</p>}
        </Panel>
      </div>
      {!goalsError && !isLoading && <GoalReminders goals={goals} limit={5} />}
      <Panel title="Application dates" description="Saved opportunity deadlines and upcoming interviews or assessments on open applications.">
        {deadlines ? <>
          <div className="pp-badges"><Badge tone="warning">{countDates(false)} due within seven days</Badge><Badge tone="error">{countDates(true)} overdue</Badge></div>
          {next.length ? <ul className="pp-work-list pp-reminder-list">{next.map((item) => <li key={item._id + item.type}>
            <Link className="pp-item-link" to={`/applications?record=${item._id}`}><CalendarClock size={18} aria-hidden="true" />
              <span><strong>{item.title} · {item.company}</strong><small>{item.type} · {formatTargetDate(item.date)}</small></span></Link>
            <Badge tone={daysUntil(item.date, today) < 0 ? "error" : "accent"}>{deadlineLabel(daysUntil(item.date, today))}</Badge>
          </li>)}</ul> : <p className="pp-muted">No application dates to review.</p>}
        </> : <p className="pp-muted">{deadlineError || "Loading application dates…"}</p>}
      </Panel>
    </div>
    <Panel title="What these measures track" className="pp-metric-explainer">
      <p className="pp-muted">Goal completion excludes archived goals. Resume basics use three equally displayed checks, with optional sections excluded from penalties. Practice is self-reported, and application stages track activity. A dash means the data is loading or unavailable. These are activity measures.</p>
    </Panel>
  </Page>;
}
