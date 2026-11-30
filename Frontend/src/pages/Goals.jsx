import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router-dom";
import PropTypes from "prop-types";
import { Archive, CalendarDays, Check, CircleCheck, Code2, Flag, Flame, FolderKanban, LayoutGrid, List, Mic2, Plus, Rocket, Target, UsersRound, Zap } from "lucide-react";
import { Button, Feedback, TextField } from "../public-site/Primitives.jsx";
import { Badge, ConfirmDialog, Dialog, EmptyState, LoadingState, Page, PageHeading, Panel, Progress, SelectField } from "../workspace/WorkspaceUi.jsx";
import { formatTargetDate, goalCounts, isNewGoalCompletion, progressPercent } from "../lib/goalMetrics.js";
import { GoalComparison, GoalStatusChart } from "../workspace/GoalAnalytics.jsx";
import GoalReminders from "../workspace/GoalReminders.jsx";
import useGoalsStore from "../store/useGoalsStore.js";
import "./Goals.css";

const categoryChoices = {
  "Technical Skills": { Icon: Code2, tone: "technical", detail: "Code & build skills" },
  "Interview Prep": { Icon: Mic2, tone: "interview", detail: "Rehearse & get feedback" },
  Projects: { Icon: FolderKanban, tone: "project", detail: "Make & ship work" },
  "Soft Skills": { Icon: UsersRound, tone: "people", detail: "Communicate & collaborate" },
};
const priorityChoices = {
  Low: { Icon: Flag, tone: "people" },
  Medium: { Icon: Zap, tone: "project" },
  High: { Icon: Flame, tone: "interview" },
};
const categories = Object.keys(categoryChoices);
const statuses = ["Not Started", "In Progress", "Completed", "Archived"];
const options = (values) => values.map((value) => <option key={value}>{value}</option>);
const confettiColors = ["#7357e8", "#39c8aa", "#ff9b4a", "#e65aac", "#58adff", "#f4cb51"];
const particles = Array.from({ length: 36 }, (_, index) => {
  const side = index % 2 ? 1 : -1;
  return { "--side": side, "--travel": `${side * (7 + (index * 13) % 38)}vw`,
    "--lift": `${-19 - (index * 7) % 34}vh`, "--fall": `${(index * 11) % 43 - 6}vh`,
    "--spin": `${side * (120 + (index * 59) % 450)}deg`, "--color": confettiColors[(index + Math.floor(index / 6)) % confettiColors.length],
    "--flight": `${1040 + (index * 29) % 560}ms`, "--delay": `${(index * 19) % 180}ms` };
});

function GoalCelebration({ completion }) {
  return <>
    <span className="pp-goal-announcement" role="status">{completion ? `Goal completed: ${completion.text}` : ""}</span>
    {completion && createPortal(
      <div key={completion.id} className="pp-milestone-confetti" aria-hidden="true">
        {particles.map((style, index) => <i className="pp-milestone-particle" key={index} style={style} />)}
      </div>, document.body)}
  </>;
}
GoalCelebration.propTypes = { completion: PropTypes.shape({ id: PropTypes.string.isRequired, text: PropTypes.string.isRequired }) };

function GoalChoices({ name, legend, choices, value, disabled, onChange }) {
  return <fieldset className={`pp-goal-choices pp-goal-choices--${name}`} disabled={disabled}>
    <legend>{legend}</legend>
    <div className="pp-goal-choice-grid">
      {Object.entries(choices).map(([label, { Icon, tone, detail }]) => <label className="pp-goal-choice" key={label} data-tone={tone}>
        <input name={name} type="radio" value={label} checked={value === label} onChange={onChange} />
        <span className="pp-goal-choice-body"><span className="pp-goal-emblem"><Icon size={18} aria-hidden="true" /></span>
          <span>{label}{detail && <small aria-hidden="true">{detail}</small>}</span><Check className="pp-choice-check" size={16} aria-hidden="true" /></span>
      </label>)}
    </div>
  </fieldset>;
}
GoalChoices.propTypes = { name: PropTypes.string.isRequired, legend: PropTypes.string.isRequired,
  choices: PropTypes.object.isRequired, value: PropTypes.string.isRequired, disabled: PropTypes.bool, onChange: PropTypes.func.isRequired };

function GoalCard({ goal, onEdit, onDelete, onSaved }) {
  const { saving, updateGoal, updateGoalProgress } = useGoalsStore();
  const [current, setCurrent] = useState(null);
  const { _id: id, progress } = goal;
  const { Icon, tone } = categoryChoices[goal.category] ?? categoryChoices[categories[0]];
  const { Icon: PriorityIcon, tone: priorityTone } = priorityChoices[goal.priority] ?? priorityChoices.Medium;
  const completed = goal.status === "Completed";
  const archived = goal.status === "Archived";
  return <Panel className="pp-goal-card" id={`goal-${id}`} data-tone={tone}
    data-state={completed ? "completed" : archived ? "archived" : undefined} tabIndex={-1}>
    <header className="pp-goal-card-heading">
      <span className="pp-goal-emblem"><Icon size={22} aria-hidden="true" /></span>
      <div>
        <div className="pp-badges"><span className="pp-goal-category">{goal.category}</span>
          <span className="pp-goal-priority" data-tone={priorityTone}><PriorityIcon size={13} aria-hidden="true" />{goal.priority} priority</span></div>
        <h3>{goal.text}</h3>
        {goal.targetDate && <p className="pp-row pp-muted"><CalendarDays size={15} aria-hidden="true" /> Due {formatTargetDate(goal.targetDate)}</p>}
      </div>
      {(completed || archived) && <div className="pp-goal-state"><Badge tone={completed ? "success" : "neutral"}>
        {completed ? <CircleCheck size={14} aria-hidden="true" /> : <Archive size={14} aria-hidden="true" />}{goal.status}
      </Badge></div>}
    </header>
    <div><div className="pp-progress-meta"><span>{progress.current} of {progress.target} {progress.unit}</span><span>{Math.round(progressPercent(progress))}%</span></div>
      <Progress value={progressPercent(progress)} label={`Progress for ${goal.text}`} /></div>
    <div className="pp-goal-actions">
      <SelectField label="Status" value={goal.status} disabled={saving} onChange={async (event) => {
        const saved = await updateGoal(id, { status: event.target.value });
        if (saved) { setCurrent(null); onSaved(goal, saved); }
      }}>{options(statuses)}</SelectField>
      <form onSubmit={async (event) => {
        event.preventDefault();
        if (current === null || !current.trim()) return;
        const saved = await updateGoalProgress(id, { current: Number(current) });
        if (saved) { setCurrent(null); onSaved(goal, saved); }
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
  onEdit: PropTypes.func.isRequired, onDelete: PropTypes.func.isRequired, onSaved: PropTypes.func.isRequired,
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
  const [fieldErrors, setFieldErrors] = useState({});
  const [completion, setCompletion] = useState(null);
  useEffect(() => { fetchGoals(); }, [fetchGoals]);

  useEffect(() => {
    if (!completion) return;
    const timer = window.setTimeout(() => setCompletion(null), 1850);
    return () => window.clearTimeout(timer);
  }, [completion]);

  function celebrate(previous, saved) {
    if (isNewGoalCompletion(previous, saved)) setCompletion({ id: `${saved._id}-${saved.completedAt}`, text: saved.text });
  }

  const { activeGoals, totalGoals, completedGoals, completionRate } = goalCounts(goals);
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
    setFieldErrors({});
    setDraft(goal ? { text: goal.text, priority: goal.priority, category: goal.category, targetDate: goal.targetDate?.slice(0, 10) || "",
      target: String(goal.progress.target), unit: goal.progress.unit } : empty);
    setEditor({ id: goal?._id });
  }
  function field(name) {
    return { value: draft[name], disabled: saving, onChange: (event) => {
      setDraft({ ...draft, [name]: event.target.value });
      if (fieldErrors[name]) setFieldErrors({ ...fieldErrors, [name]: undefined });
    } };
  }
  async function submit(event) {
    event.preventDefault();
    const input = event.currentTarget;
    const target = Number(draft.target);
    const errors = {};
    if (!draft.text.trim()) errors.text = "Enter a goal description.";
    if (!Number.isFinite(target) || target <= 0) errors.target = "Enter a target greater than zero.";
    if (!draft.unit.trim()) errors.unit = "Enter a unit, such as sessions or hours.";
    setFieldErrors(errors);
    setActionError(null);
    const first = Object.keys(errors)[0];
    if (first) {
      input.querySelector(`#goal-${first === "text" ? "description" : first}`)?.focus();
      return;
    }
    const data = { text: draft.text.trim(), priority: draft.priority, category: draft.category,
      targetDate: draft.targetDate || null, progress: { target: Number(draft.target), unit: draft.unit.trim() } };
    const previous = goals.find((goal) => goal._id === editor.id);
    const result = editor.id ? await updateGoal(editor.id, data) : await addGoal(data);
    if (result) { celebrate(previous, result); setEditor(null); }
    setActionError(result ? null : useGoalsStore.getState().error);
  }

  return <Page className="pp-goals-page">
    <GoalCelebration completion={completion} />
    <PageHeading className="pp-feature-heading pp-tone-violet pp-goals-heading" icon={Target} label="Planning" title="Goals" actions={<Button onClick={() => open()} disabled={isLoading || saving}><Plus size={18} aria-hidden="true" /> New goal</Button>}>
      Set measurable milestones and track your progress as you prepare for placements.
    </PageHeading>
    {error && !editor && !deleting && <div className="pp-toolbar"><Feedback>{error}</Feedback><Button variant="secondary" onClick={fetchGoals} disabled={saving}>Reload goals</Button></div>}
    {isLoading && !goals.length ? <LoadingState>Loading goals…</LoadingState> : (goals.length > 0 || !error) && <>
      <dl className="pp-work-metrics pp-goal-metrics" aria-label="Goal summary">
        {[["Active", activeGoals, Target, "technical"], ["Completed", completedGoals, CircleCheck, "people"],
          ["Completion rate", `${Math.round(completionRate)}%`, Zap, "project"], ["Archived", goals.length - totalGoals, Archive, "neutral"]].map(([label, value, Icon, tone]) =>
          <div className="pp-metric" key={label} data-tone={tone}><dt>{label}</dt><dd><strong>{value}</strong>
            <span className="pp-goal-emblem" aria-hidden="true"><Icon size={18} /></span></dd></div>)}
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
              {visible.map((goal) => <GoalCard key={goal._id} goal={goal} onEdit={() => open(goal)} onSaved={celebrate}
                onDelete={() => { setActionError(null); setDeleting(goal); }} />)}
            </div> : <EmptyState title="No matching goals" action={<Button variant="secondary" onClick={() => { setCategory(""); setStatus(""); }}>Clear filters</Button>}>Try a different category or status.</EmptyState>}
          </div>
        </div>}
    </>}
    <Dialog open={Boolean(editor)} title={editor?.id ? "Edit goal" : "New goal"} onDismiss={() => setEditor(null)} busy={saving}
      className="pp-goal-dialog" icon={editor?.id ? Target : Rocket} initialFocus="#goal-description" keepMounted
      description="Give your goal a target you can measure.">
      <form onSubmit={submit} className="pp-goal-form">
        <TextField id="goal-description" label="Goal description" placeholder="e.g. Practice four mock interviews" error={fieldErrors.text} maxLength={500} required {...field("text")} />
        <GoalChoices name="category" legend="Category" choices={categoryChoices} {...field("category")} />
        <GoalChoices name="priority" legend="Priority" choices={priorityChoices} {...field("priority")} />
        <div className="pp-goal-targets">
          <TextField id="goal-target" label="Progress target" placeholder="4" error={fieldErrors.target} type="number" min="0" step="any" required {...field("target")} />
          <TextField id="goal-unit" label="Unit" error={fieldErrors.unit} maxLength={40} required {...field("unit")} />
          <div className="pp-goal-date"><TextField id="goal-date" label="Target date (optional)" type="date" {...field("targetDate")} /></div>
        </div>
        <Feedback>{actionError}</Feedback>
        <div className="pp-dialog-actions"><Button variant="secondary" disabled={saving} onClick={() => setEditor(null)}>Cancel</Button>
          <Button className="pp-gradient-action" type="submit" disabled={saving}>{saving ? "Saving…" : editor?.id ? "Save changes" : "Create goal"}</Button></div>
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
