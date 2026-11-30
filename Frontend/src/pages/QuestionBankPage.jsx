import { useEffect, useRef, useState } from "react";
import { BookOpen, CircleCheck, RotateCcw, Tags, Video } from "lucide-react";
import { Button, ButtonLink, Feedback, TextField } from "../public-site/Primitives.jsx";
import { Badge, EmptyState, LoadingState, Page, PageHeading, Panel, Progress, SelectField, TextArea } from "../workspace/WorkspaceUi.jsx";
import { useAuthStore } from "../store/useAuthStore.js";
import { usePreparationStore } from "../store/usePreparationStore.js";
import { axiosInstance, requestError } from "../lib/axios.js";

export default function QuestionBankPage() {
  const userId = useAuthStore((state) => state.authUser?._id);
  const { catalog, practice, loadCatalog, loadPractice, applyPractice } = usePreparationStore();
  const [category, setCategory] = useState("");
  const [query, setQuery] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [mode, setMode] = useState("");
  const [selected, setSelected] = useState(null);
  const [revealed, setRevealed] = useState(false);
  const [drafts, setDrafts] = useState({});
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const previousQuestion = useRef(null);
  useEffect(() => { void loadCatalog(); void loadPractice(); }, [loadCatalog, loadPractice]);

  const questions = catalog.data?.questions || [];
  const states = new Map(practice.data?.map((row) => [row.questionId, row]));
  const categories = [...new Set(questions.map(({ category }) => category))];
  const term = query.trim().toLowerCase();
  const visible = questions.filter((item) => {
    const state = states.get(item.id);
    return (!category || item.category === category) && (!difficulty || item.difficulty === difficulty) &&
      (!mode || (mode === "practiced" ? state?.practiced : state?.revision)) &&
      (!term || [item.category, item.question, ...item.tags].some((text) => text.toLowerCase().includes(term)));
  });
  const practiced = questions.filter(({ id }) => states.get(id)?.practiced).length;
  const resumed = practice.data?.find(({ practiced, revision, notes }) => practiced || revision || notes)?.questionId;
  const current = selected ? questions.find(({ id }) => id === selected) : null;
  const currentIndex = visible.findIndex(({ id }) => id === current?.id);
  const state = states.get(current?.id) || {};
  const notes = drafts[current?.id] ?? state.notes ?? "";

  function open(id, trigger) {
    if (trigger) previousQuestion.current = trigger;
    setSelected(id); setRevealed(false); setError(""); setNotice("");
    requestAnimationFrame(() => document.getElementById("practice-question-title")?.focus());
  }
  function move(delta) {
    if (currentIndex >= 0 && visible[currentIndex + delta]) open(visible[currentIndex + delta].id);
  }
  function closeQuestion() {
    setSelected(null);
    requestAnimationFrame(() => {
      const trigger = previousQuestion.current;
      (trigger?.isConnected ? trigger : document.getElementById("question-search"))?.focus();
    });
  }
  async function save(fields) {
    if (!current || pending || !practice.data) return;
    setPending(true); setError(""); setNotice("");
    try {
      const { data } = await axiosInstance.put(`/interviews/progress/${current.id}`, fields);
      if (useAuthStore.getState().authUser?._id !== userId) return;
      applyPractice(data);
      if ("notes" in fields) setDrafts((previous) => ({ ...previous, [current.id]: data.notes }));
      setNotice("Practice progress saved.");
    } catch (error) { setError(requestError(error, "Could not save practice progress")); }
    finally { setPending(false); }
  }

  if ((catalog.pending && !catalog.data) || (!catalog.data && !catalog.error)) return <Page><LoadingState>Loading question bank…</LoadingState></Page>;
  return <Page className="pp-learning-page">
    <PageHeading className="pp-feature-heading pp-tone-blue" icon={BookOpen} label="Interview preparation" title="Question bank" actions={<ButtonLink to="/videocall" variant="secondary"><Video size={17} aria-hidden="true" /> Peer practice call</ButtonLink>}>
      Work through original interview prompts, then compare your answer with a reference explanation.
    </PageHeading>
    {(catalog.error || practice.error) && <div className="pp-row"><Feedback>{catalog.error || practice.error}</Feedback>
      <Button variant="secondary" onClick={() => { void loadCatalog(); void loadPractice(true); }}>Retry</Button></div>}
    {questions.length > 0 && <div className="pp-question-layout">
      <Panel title="Browse questions" className="pp-question-filters">
        <div className="pp-stack">
          <TextField id="question-search" type="search" maxLength={100} label="Search question bank" value={query} onChange={(event) => setQuery(event.target.value)} />
          <SelectField label="Category" value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="">All categories</option>{categories.map((name) => <option key={name}>{name}</option>)}
          </SelectField>
          <SelectField label="Difficulty" value={difficulty} onChange={(event) => setDifficulty(event.target.value)}>
            <option value="">All difficulties</option>{["Easy", "Medium", "Hard"].map((value) => <option key={value}>{value}</option>)}
          </SelectField>
          <SelectField label="Practice status" value={mode} onChange={(event) => setMode(event.target.value)}>
            <option value="">Any status</option><option value="practiced">Practiced</option><option value="revision">For revision</option>
          </SelectField>
          {practice.data && <div className="pp-practice-progress"><div className="pp-progress-meta"><span><CircleCheck size={15} aria-hidden="true" /> Marked practiced</span><strong>{practiced} / {questions.length}</strong></div>
            <Progress value={100 * practiced / questions.length} label="Questions marked practiced" /></div>}
          {resumed && !selected && <Button variant="secondary" onClick={(event) => open(resumed, event.currentTarget)}><RotateCcw size={16} aria-hidden="true" /> Resume practice</Button>}
        </div>
      </Panel>
      <div className="pp-stack">
        {current && <Panel title="Practice question" className="pp-practice-view" actions={<Button variant="quiet" disabled={pending} onClick={closeQuestion}>Back to results</Button>}>
          <div className="pp-stack">
            <div className="pp-badges"><Badge tone="accent">{current.category}</Badge><span className="pp-difficulty" data-difficulty={current.difficulty}>{current.difficulty}</span>{state.revision && <Badge tone="warning">For revision</Badge>}</div>
            <h3 id="practice-question-title" tabIndex={-1} className="pp-practice-question">{current.question}</h3>
            {current.tags.length > 0 && <p className="pp-row pp-hint"><Tags size={15} aria-hidden="true" />{current.tags.join(" · ")}</p>}
            <div className="pp-row"><Button variant="secondary" aria-expanded={revealed} aria-controls="reference-answer" onClick={() => setRevealed(!revealed)}>{revealed ? "Hide answer" : "Reveal answer"}</Button>
              <Button variant="secondary" aria-pressed={Boolean(state.practiced)} disabled={pending || !practice.data} onClick={() => save({ practiced: !state.practiced })}>{state.practiced ? "Practiced" : "Mark as practiced"}</Button>
              <Button variant="secondary" aria-pressed={Boolean(state.revision)} disabled={pending || !practice.data} onClick={() => save({ revision: !state.revision })}>{state.revision ? "Remove revision mark" : "Mark for revision"}</Button></div>
            <section id="reference-answer" className="pp-answer" hidden={!revealed}><h4>Reference answer</h4><p>{current.answer}</p></section>
            <div className="pp-practice-notebook"><TextArea id="practice-notes" label="Private practice notes" value={notes} rows={3} maxLength={1500} disabled={pending || !practice.data}
              onChange={(event) => setDrafts({ ...drafts, [current.id]: event.target.value })} /></div>
            <div className="pp-row"><Button variant="secondary" disabled={pending || !practice.data || notes === (state.notes || "")} onClick={() => save({ notes })}>Save notes</Button>
              <Button variant="quiet" disabled={pending || currentIndex < 1} onClick={() => move(-1)}>Previous question</Button>
              <Button variant="quiet" disabled={pending || currentIndex < 0 || currentIndex === visible.length - 1} onClick={() => move(1)}>Next question</Button></div>
            <Feedback>{error}</Feedback><Feedback tone={pending ? "notice" : "success"}>{pending ? "Saving practice progress…" : notice}</Feedback>
          </div>
        </Panel>}
        <Panel title="Question results" description={`${visible.length} of ${questions.length} questions`}>
          {visible.length ? <ul className="pp-question-list">{visible.map((item) => <li key={item.id}>
            <button type="button" disabled={pending} aria-pressed={selected === item.id} onClick={(event) => open(item.id, event.currentTarget)}>
              <span><strong>{item.question}</strong><small>{item.category} <span aria-hidden="true">·</span> <span className="pp-difficulty" data-difficulty={item.difficulty}>{item.difficulty}</span></small></span>
              {states.get(item.id)?.revision ? <Badge tone="warning">Revision</Badge> : states.get(item.id)?.practiced && <Badge tone="success">Practiced</Badge>}
            </button>
          </li>)}</ul> : <EmptyState icon={BookOpen} title="No matching questions" action={<Button variant="secondary" onClick={() => { setCategory(""); setQuery(""); setDifficulty(""); setMode(""); }}>Clear filters</Button>} />}
        </Panel>
      </div>
    </div>}
  </Page>;
}
