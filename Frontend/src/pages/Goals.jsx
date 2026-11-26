import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import PropTypes from "prop-types";
import { CalendarDays, LayoutGrid, List, Plus, Target } from "lucide-react";
import { Button, Feedback, TextField } from "../public-site/Primitives.jsx";
import { Badge, ConfirmDialog, Dialog, EmptyState, LoadingState, Page, PageHeading, Panel, Progress, SelectField } from "../workspace/WorkspaceUi.jsx";
import { formatTargetDate, goalCounts, progressPercent } from "../lib/goalMetrics.js";
import { GoalComparison, GoalStatusChart } from "../workspace/GoalAnalytics.jsx";
import GoalReminders from "../workspace/GoalReminders.jsx";
import useGoalsStore from "../store/useGoalsStore.js";

const categories = ["Technical Skills", "Interview Prep", "Projects", "Soft Skills"];
const priorities = ["Low", "Medium", "High"];
const statuses = ["Not Started", "In Progress", "Completed", "Archived"];
const options = (values) => values.map((value) => <option key={value}>{value}</option>);

function GoalCard({ goal, onEdit, onDelete }) {
  const { saving, updateGoal, updateGoalProgress } = useGoalsStore();
  const [current, setCurrent] = useState(null);
  const { _id: id, progress } = goal;
  return <Panel className="pp-goal-card" id={`goal-${id}`} tabIndex={-1}>
    <div className="pp-badges"><Badge tone="accent">{goal.category}</Badge><Badge tone={goal.priority === "High" ? "warning" : "neutral"}>{goal.priority} priority</Badge></div>
    <h3>{goal.text}</h3>
    {goal.targetDate && <p className="pp-row pp-muted"><CalendarDays size={16} aria-hidden="true" /> Due {formatTargetDate(goal.targetDate)}</p>}
    <div><div className="pp-progress-meta"><span>{progress.current} of {progress.target} {progress.unit}</span><span>{Math.round(progressPercent(progress))}%</span></div>
      <Progress value={progressPercent(progress)} label={`Progress for ${goal.text}`} /></div>
    <div className="pp-goal-actions">
      <SelectField label="Status" value={goal.status} disabled={saving} onChange={(event) => updateGoal(id, { status: event.target.value })}>{options(statuses)}</SelectField>
      <form onSubmit={async (event) => {
        event.preventDefault();
        if (current === null || !current.trim()) return;
        if (await updateGoalProgress(id, { current: Number(current) })) setCurrent(null);
      }}><TextField id={`progress-${id}`} label="Progress" type="number" step="any" min="0" max={progress.target}
          value={current ?? progress.current} onChange={(event) => setCurrent(event.target.value)} disabled={saving} required />
        <Button type="submit" variant="secondary" disabled={saving || current === null}>Save progress</Button>
      </form>
    </div>
    <div className="pp-card-actions"><Button variant="quiet" onClick={onEdit} disabled={saving}>Edit goal</Button>
      <Button variant="quiet" onClick={onDelete} disabled={saving}>Delete goal</Button></div>
  </Panel>;
}
GoalCard.propTypes = {
  goal: PropTypes.shape({ _id: PropTypes.string.isRequired, text: PropTypes.string.isRequired, category: PropTypes.string.isRequired,
    priority: PropTypes.string.isRequired, status: PropTypes.string.isRequired, targetDate: PropTypes.string,
    progress: PropTypes.shape({ current: PropTypes.number.isRequired, target: PropTypes.number.isRequired, unit: PropTypes.string.isRequired }).isRequired }).isRequired,
  onEdit: PropTypes.func.isRequired, onDelete: PropTypes.func.isRequired,
};

const empty = { text: "", category: categories[0], priority: "Medium", targetDate: "", target: "", unit: "hours" };

export default function Goals() {
  const { goals, isLoading, saving, error, fetchGoals, addGoal, updateGoal, deleteGoal } = useGoalsStore();
  const [view, setView] = useState("grid");
  const [status, setStatus] = useState("");
  const [category, setCategory] = useState("");
  const { hash } = useLocation();
  const [editor, setEditor] = useState(null);
  const [draft, setDraft] = useState(empty);
  const [deleting, setDeleting] = useState(null);
  const [actionError, setActionError] = useState(null);
  useEffect(() => { fetchGoals(); }, [fetchGoals]);

  const { totalGoals, completedGoals, completionRate } = goalCounts(goals);
  const linkedId = hash.startsWith("#goal-") ? hash.slice(6) : "";
  useEffect(() => {
    if (!linkedId || !goals.some((goal) => goal._id === linkedId)) return;
    const element = document.getElementById(`goal-${linkedId}`);
    element?.scrollIntoView({ block: "center" });
    element?.focus({ preventScroll: true });
  }, [goals, linkedId]);
  const visible = goals.filter((goal) => goal._id === linkedId || ((!status || goal.status === status) && (!category || goal.category === category)));
  function open(goal) {
    setActionError(null);
    setDraft(goal ? { text: goal.text, priority: goal.priority, category: goal.category, targetDate: goal.targetDate?.slice(0, 10) || "",
      target: String(goal.progress.target), unit: goal.progress.unit } : empty);
    setEditor({ id: goal?._id });
  }
  function field(name) {
    return { value: draft[name], disabled: saving, onChange: (event) => setDraft({ ...draft, [name]: event.target.value }) };
  }
  async function submit(event) {
    event.preventDefault();
    const data = { text: draft.text.trim(), priority: draft.priority, category: draft.category,
      targetDate: draft.targetDate || null, progress: { target: Number(draft.target), unit: draft.unit.trim() } };
    const result = editor.id ? await updateGoal(editor.id, data) : await addGoal(data);
    if (result) setEditor(null);
    setActionError(result ? null : useGoalsStore.getState().error);
  }

  return <Page>
    <PageHeading label="Planning" title="Goals" actions={<Button onClick={() => open()} disabled={isLoading || saving}><Plus size={18} aria-hidden="true" /> New goal</Button>}>
      Set measurable milestones and track your progress as you prepare for placements.
    </PageHeading>
    {error && !editor && !deleting && <div className="pp-toolbar"><Feedback>{error}</Feedback><Button variant="secondary" onClick={fetchGoals} disabled={saving}>Reload goals</Button></div>}
    {isLoading && !goals.length ? <LoadingState>Loading goals…</LoadingState> : (goals.length > 0 || !error) && <>
      <dl className="pp-work-metrics" aria-label="Goal summary">
        {[["Active", totalGoals], ["Completed", completedGoals], ["Completion rate", `${Math.round(completionRate)}%`], ["Archived", goals.length - totalGoals]].map(([label, value]) =>
          <div className="pp-metric" key={label}><dt>{label}</dt><dd><strong>{value}</strong></dd></div>)}
      </dl>
      {!goals.length ? <EmptyState icon={Target} title="No goals yet" action={<Button onClick={() => open()}>Create a goal</Button>}>Start with a task you can measure, such as completing five practice interviews.</EmptyState> :
        <div className="pp-stack">
          <GoalReminders goals={goals} />
          <div className="pp-goal-analysis"><GoalStatusChart goals={goals} /><GoalComparison goals={visible} /></div>
          <div>
            <div className="pp-toolbar">
              <SelectField label="Filter by category" value={category} onChange={(event) => setCategory(event.target.value)}><option value="">All categories</option>{options(categories)}</SelectField>
              <SelectField label="Filter by status" value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option>{options(statuses)}</SelectField>
              <div className="pp-segmented" role="group" aria-label="Goal view">
                <button type="button" aria-label="Grid view" title="Grid view" aria-pressed={view === "grid"} onClick={() => setView("grid")}><LayoutGrid size={18} aria-hidden="true" /></button>
                <button type="button" aria-label="List view" title="List view" aria-pressed={view === "list"} onClick={() => setView("list")}><List size={18} aria-hidden="true" /></button>
              </div>
            </div>
            {visible.length ? <div className={view === "grid" ? "pp-goal-grid" : "pp-goal-list"}>
              {visible.map((goal) => <GoalCard key={goal._id} goal={goal} onEdit={() => open(goal)}
                onDelete={() => { setActionError(null); setDeleting(goal); }} />)}
            </div> : <EmptyState title="No matching goals" action={<Button variant="secondary" onClick={() => { setCategory(""); setStatus(""); }}>Clear filters</Button>}>Try a different category or status.</EmptyState>}
          </div>
        </div>}
    </>}
    <Dialog open={Boolean(editor)} title={editor?.id ? "Edit goal" : "New goal"} onDismiss={() => setEditor(null)} busy={saving}>
      <form onSubmit={submit}>
        <div className="pp-form-grid">
          <div className="pp-wide"><TextField id="goal-description" label="Goal description" maxLength={500} required {...field("text")} /></div>
          <SelectField label="Category" {...field("category")}>{options(categories)}</SelectField>
          <SelectField label="Priority" {...field("priority")}>{options(priorities)}</SelectField>
          <TextField id="goal-target" label="Progress target" type="number" min="0" step="any" required {...field("target")} />
          <TextField id="goal-unit" label="Unit" maxLength={40} required {...field("unit")} />
          <TextField id="goal-date" label="Target date (optional)" type="date" {...field("targetDate")} />
        </div>
        <Feedback>{actionError}</Feedback>
        <div className="pp-dialog-actions"><Button variant="secondary" disabled={saving} onClick={() => setEditor(null)}>Cancel</Button><Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save goal"}</Button></div>
      </form>
    </Dialog>
    <ConfirmDialog open={Boolean(deleting)} title="Delete goal?" label="Delete goal" busy={saving} onDismiss={() => setDeleting(null)}
      onConfirm={async () => {
        if (await deleteGoal(deleting._id)) setDeleting(null);
        setActionError(useGoalsStore.getState().error);
      }}>
      This will permanently remove “{deleting?.text}”. <Feedback>{actionError}</Feedback>
    </ConfirmDialog>
  </Page>;
}
