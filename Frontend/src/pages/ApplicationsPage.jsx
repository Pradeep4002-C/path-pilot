import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { BriefcaseBusiness, CalendarDays, ExternalLink, LayoutGrid, List, Plus } from "lucide-react";
import { Button, Feedback, TextField } from "../public-site/Primitives.jsx";
import { Badge, ConfirmDialog, Dialog, EmptyState, LoadingState, Page, PageHeading, Panel, SelectField, TextArea } from "../workspace/WorkspaceUi.jsx";
import { axiosInstance, requestError } from "../lib/axios.js";
import { applicationDeadlines, deadlineLabel } from "../lib/preparation.js";
import { formatTargetDate } from "../lib/goalMetrics.js";
import { safeProjectLink } from "../lib/resumeDraft.js";
import { usePreparationStore } from "../store/usePreparationStore.js";

const stages = ["Saved", "Applied", "Assessment", "Interview", "Offer received", "Accepted", "Rejected", "Withdrawn"];
const modes = ["On-site", "Remote", "Hybrid"];
const dateFields = [["appliedOn", "Application date"], ["deadline", "Application deadline"], ["nextEventOn", "Next interview or assessment date"]];
const textFields = [["company", "Company name", 160], ["title", "Job title", 160], ["location", "Location", 160],
  ["url", "Opportunity URL", 2048], ["compensation", "Expected compensation", 160]];
const applicationDraft = (item) => Object.fromEntries(Object.keys(initial).map((key) => [key,
  dateFields.some(([name]) => name === key) ? (item[key]?.slice(0, 10) || "") : item[key] ?? initial[key]]));
const initial = { company: "", title: "", stage: "Saved", appliedOn: "", deadline: "", nextEventOn: "", location: "", workMode: "", notes: "", url: "", compensation: "" };

export default function ApplicationsPage() {
  const { loadApplicationSummary } = usePreparationStore();
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const pendingMutation = useRef(false);
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState("");
  const [dialogError, setDialogError] = useState("");
  const [notice, setNotice] = useState("");
  const [filter, setFilter] = useState({ search: "", stage: "", sort: "updated", page: 1 });
  const [view, setView] = useState(() => matchMedia("(max-width: 40rem)").matches ? "list" : "board");
  const [editor, setEditor] = useState(null);
  const [draft, setDraft] = useState(initial);
  const [deleting, setDeleting] = useState(null);
  const [params, setParams] = useSearchParams();
  const linkedRecord = params.get("record");
  const activeEditor = editor?.linkedRecord === linkedRecord ? editor : null;

  useEffect(() => {
    setEditor((current) => current?.linkedRecord && current.linkedRecord !== linkedRecord ? null : current);
    if (!linkedRecord) return;
    const controller = new AbortController();
    axiosInstance.get(`/applications/${encodeURIComponent(linkedRecord)}`, { signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        setDraft(applicationDraft(data));
        setEditor({ id: data._id, linkedRecord });
      })
      .catch((error) => { if (!controller.signal.aborted) setDialogError(requestError(error, "Could not open the application")); });
    setDialogError("");
    return () => controller.abort();
  }, [linkedRecord]);

  function removeRecordParam() {
    if (!linkedRecord) return;
    const next = new URLSearchParams(params);
    next.delete("record");
    setParams(next, { replace: true });
  }

  function closeEditor() {
    setEditor(null); setDialogError("");
    removeRecordParam();
  }

  useEffect(() => {
    const controller = new AbortController();
    const params = { ...filter };
    if (!params.stage) delete params.stage;
    setError("");
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const { data } = await axiosInstance.get("/applications", { params, signal: controller.signal });
        if (controller.signal.aborted) return;
        if (!Array.isArray(data?.rows) || !data.stages || typeof data.stages !== "object" ||
            !Number.isInteger(data.total) || !Number.isInteger(data.filtered) ||
            !Number.isInteger(data.page) || !Number.isInteger(data.pageSize) ||
            !data.rows.every((row) => row && typeof row.company === "string" && typeof row.title === "string" && stages.includes(row.stage))) {
          setError("The server returned an incomplete application list. Try again.");
          return;
        }
        setData(data);
      } catch (error) {
        if (!controller.signal.aborted) setError(requestError(error, "Could not load applications"));
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, filter.search ? 230 : 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [filter, revision]);

  const change = (name, value) => setFilter((old) => ({ ...old, [name]: value, page: name === "page" ? value : 1 }));
  const field = (name) => ({ value: draft[name], disabled: busy, onChange: (event) => setDraft({ ...draft, [name]: event.target.value }) });

  function open(item, stage = "Saved") {
    setDialogError("");
    setDraft(item ? applicationDraft(item) : { ...initial, stage });
    setEditor({ id: item?._id, linkedRecord: null });
    removeRecordParam();
  }
  async function mutate(method, path, fields, message, inDialog = false) {
    if (pendingMutation.current) return false;
    pendingMutation.current = true;
    setBusy(true); setError(""); setDialogError(""); setNotice("");
    try {
      await axiosInstance({ method, url: path, data: fields });
      setNotice(message);
      if (method === "delete" && data?.rows.length === 1 && filter.page > 1) change("page", filter.page - 1);
      setRevision((value) => value + 1);
      void loadApplicationSummary(true);
      return true;
    } catch (error) {
      (inDialog ? setDialogError : setError)(requestError(error, "Could not update the application"));
      return false;
    } finally {
      pendingMutation.current = false;
      setBusy(false);
    }
  }
  function renderItem(item) {
    const date = item.nextEventOn || item.deadline;
    const reminder = applicationDeadlines([item]).find((entry) => entry.date === date);
    const link = safeProjectLink(item.url);
    return <article className="pp-application-card" data-stage={item.stage} key={item._id} id={`application-${item._id}`}>
      <div className="pp-row"><span className="pp-company-mark" aria-hidden="true">{item.company.slice(0, 2).toUpperCase()}</span><div className="pp-wrap"><h3>{item.title}</h3><p className="pp-muted">{item.company}</p></div></div>
      {view === "list" && <p className="pp-stage-label">{item.stage}</p>}
      {(item.location || item.workMode) && <p className="pp-muted">{[item.location, item.workMode].filter(Boolean).join(" · ")}</p>}
      {date && <div className="pp-row pp-muted"><CalendarDays size={15} aria-hidden="true" />
        <span>{item.nextEventOn ? "Next event" : "Deadline"} · {formatTargetDate(date)}</span>
        {reminder && <Badge tone={reminder.days < 0 ? "error" : reminder.days < 4 ? "warning" : "neutral"}>{deadlineLabel(reminder.days)}</Badge>}</div>}
      {view === "list" && item.notes && <details><summary>Notes</summary><p className="pp-wrap pp-application-notes">{item.notes}</p></details>}
      <SelectField label="Application stage" value={item.stage} disabled={busy || loading} onChange={(event) =>
        mutate("patch", `/applications/${item._id}`, { stage: event.target.value }, `Application moved to ${event.target.value}.`)}>{stages.map((stage) => <option key={stage}>{stage}</option>)}</SelectField>
      <div className="pp-row"><Button variant="quiet" disabled={busy} onClick={() => open(item)}>Edit application</Button>
        <Button variant="quiet" disabled={busy} onClick={() => { setDialogError(""); setDeleting(item); }}>Delete application</Button>
        {link && <a className="pp-button pp-button--quiet" href={link} target="_blank" rel="noreferrer"><ExternalLink size={15} aria-hidden="true" /> Opportunity</a>}</div>
    </article>;
  }

  return <Page className="pp-tracker-page">
    <PageHeading className="pp-feature-heading pp-tone-amber" icon={BriefcaseBusiness} label="Career pipeline" title="Application tracker"
      actions={<Button onClick={() => open(null)}><Plus size={18} aria-hidden="true" /> New application</Button>}>
      Track opportunities you find, keep your notes in one place and prepare for your next step.
    </PageHeading>
    {error && <div className="pp-row"><Feedback>{error}</Feedback><Button variant="secondary" onClick={() => setRevision((value) => value + 1)}>Retry</Button></div>}
    <Feedback tone="success">{notice}</Feedback>
    {linkedRecord && !activeEditor && <Feedback>{dialogError}</Feedback>}
    {data && <dl className="pp-work-metrics" aria-label="Application totals">
      {[["All records", data.total], ["Saved", data.stages.Saved || 0], ["Interview", data.stages.Interview || 0], ["Offer or accepted", (data.stages["Offer received"] || 0) + (data.stages.Accepted || 0)]].map(([label, value]) =>
        <div className="pp-metric" key={label}><dt>{label}</dt><dd><strong>{value}</strong></dd></div>)}
    </dl>}
    <Panel className="pp-toolbar pp-tracker-toolbar">
      <TextField label="Search applications" id="application-search" type="search" maxLength={120} value={filter.search} onChange={(event) => change("search", event.target.value)} />
      <SelectField label="Filter by stage" value={filter.stage} onChange={(event) => change("stage", event.target.value)}>
        <option value="">All stages</option>{stages.map((stage) => <option key={stage}>{stage}</option>)}
      </SelectField>
      <SelectField label="Sort applications" value={filter.sort} onChange={(event) => change("sort", event.target.value)}>
        <option value="updated">Recently updated</option><option value="company">Company</option><option value="deadline">Latest deadline</option>
      </SelectField>
      <div className="pp-segmented" role="group" aria-label="Application view">
        <button type="button" aria-pressed={view === "board"} onClick={() => setView("board")}><LayoutGrid size={16} aria-hidden="true" /> Board</button>
        <button type="button" aria-pressed={view === "list"} onClick={() => setView("list")}><List size={16} aria-hidden="true" /> List</button>
      </div>
    </Panel>
    {loading && <LoadingState>Loading applications…</LoadingState>}
    {!loading && data && (data.rows.length ? view === "board" ? <><p className="pp-hint pp-board-hint">Scroll the board to see all stages, or filter by stage.</p><div className="pp-application-board" tabIndex={0} aria-label="Application board. Scroll to see all stages.">
      {(filter.stage ? [filter.stage] : stages).map((stage) => <section className="pp-application-lane" data-stage={stage} key={stage}>
        <header><h2 className="pp-stage-label">{stage}</h2><Badge>{data.stages[stage] || 0}</Badge></header>
        {data.rows.filter((row) => row.stage === stage).map(renderItem)}
        {!data.rows.some((row) => row.stage === stage) && <p className="pp-muted">No records in this view.</p>}
      </section>)}
    </div></> : <div className="pp-application-list">{data.rows.map(renderItem)}</div> :
      <EmptyState icon={BriefcaseBusiness} title={data.total ? "No matching applications" : "Track your first opportunity"}
        action={data.total ? <Button variant="secondary" onClick={() => setFilter({ search: "", stage: "", sort: "updated", page: 1 })}>Clear filters</Button> : <Button onClick={() => open(null)}>New application</Button>}>
        {data.total ? "Try another company, title, location or stage." : "Save a role you are considering and update its stage as you make progress."}
      </EmptyState>)}
    {!loading && data && data.filtered > data.pageSize && <div className="pp-dialog-actions">
      <Button variant="secondary" disabled={data.page <= 1} onClick={() => change("page", data.page - 1)}>Previous page</Button>
      <span className="pp-muted">Page {data.page} of {Math.ceil(data.filtered / data.pageSize)}</span>
      <Button variant="secondary" disabled={data.page * data.pageSize >= data.filtered} onClick={() => change("page", data.page + 1)}>Next page</Button>
    </div>}
    <Dialog open={Boolean(activeEditor)} title={activeEditor?.id ? "Edit application" : "New application"} icon={BriefcaseBusiness} className="pp-application-dialog" initialFocus="#application-company" busy={busy} onDismiss={closeEditor}>
      <form className="pp-stack" onSubmit={async (event) => {
        event.preventDefault();
        const updated = await mutate(activeEditor.id ? "patch" : "post", activeEditor.id ? `/applications/${activeEditor.id}` : "/applications", draft, activeEditor.id ? "Application updated." : "Application created.", true);
        if (updated) closeEditor();
      }}>
        <fieldset className="pp-tracker-fields"><legend>Opportunity details</legend><div className="pp-form-grid">
          {textFields.map(([name, label, maxLength]) => <TextField id={`application-${name}`} key={name} label={label} maxLength={maxLength} type={name === "url" ? "url" : "text"}
            required={["company", "title"].includes(name)} {...field(name)} />)}
          <SelectField label="Stage" {...field("stage")}>{stages.map((value) => <option key={value}>{value}</option>)}</SelectField>
          <SelectField label="Work mode" {...field("workMode")}><option value="">Choose if known</option>{modes.map((mode) => <option key={mode}>{mode}</option>)}</SelectField>
        </div></fieldset>
        <fieldset className="pp-tracker-fields"><legend>Dates</legend><div className="pp-form-grid">
          {dateFields.map(([name, label]) => <TextField key={name} id={`application-${name}`} label={label} type="date" {...field(name)} />)}
        </div></fieldset>
        <TextArea id="application-notes" label="Job description or notes" rows={3} maxLength={5000} {...field("notes")} />
        <Feedback>{dialogError}</Feedback>
        <div className="pp-dialog-actions"><Button variant="secondary" disabled={busy} onClick={closeEditor}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save application"}</Button></div>
      </form>
    </Dialog>
    <ConfirmDialog open={Boolean(deleting)} title="Delete application?" label="Delete application" busy={busy} onDismiss={() => setDeleting(null)} onConfirm={async () => {
      if (await mutate("delete", `/applications/${deleting._id}`, undefined, "Application deleted.", true)) setDeleting(null);
    }}>Remove {deleting?.title} at {deleting?.company}. <Feedback>{dialogError}</Feedback></ConfirmDialog>
  </Page>;
}
