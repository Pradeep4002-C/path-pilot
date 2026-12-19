import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { BriefcaseBusiness, Check, Eye, FileText, Palette, Plus, Printer, Save, ScanSearch, Sparkles, UserRound } from "lucide-react";
import { useAuthStore } from "../store/useAuthStore.js";
import { emptyResume, readResumeDraft, resumeColors, resumeFonts, summaryStarter, summaryTemplates, templateStyles, writeResumeDraft } from "../lib/resumeDraft.js";
import { Button, Feedback, TextField } from "../public-site/Primitives.jsx";
import { Badge, LoadingState, Page, PageHeading, Panel, SelectField, TextArea } from "../workspace/WorkspaceUi.jsx";
import ResumeDocument from "../features/resume/ResumeDocument.jsx";
import "./Resume.css";

const ResumeAssistant = lazy(() => import("../features/resume/ResumeAssistant.jsx"));
const JobMatch = lazy(() => import("../features/resume/JobMatch.jsx"));
const steps = [["Style", Palette], ["Personal info", UserRound], ["Experience & projects", BriefcaseBusiness], ["Final preview", Eye]];
const splitPane = "(min-width: 68rem)";
const contactFields = [
  ["name", "Full name", "text", "name"], ["email", "Email", "email", "email"], ["phone", "Phone", "tel", "tel"],
  ["location", "Location", "text", "address-level2"], ["linkedin", "LinkedIn profile", "url", "url"], ["portfolio", "Portfolio", "url", "url"],
];
const sections = [
  ["experience", "Experience", "position", [["title", "Job title"], ["company", "Organization"], ["duration", "Dates or duration"], ["description", "Description"]]],
  ["education", "Education", "education entry", [["degree", "Degree or qualification"], ["institution", "Institution"], ["year", "Year"], ["gpa", "GPA or grade"]]],
  ["projects", "Projects", "project", [["name", "Project name"], ["technologies", "Technologies"], ["link", "Project link"], ["description", "Description"]]],
];
const skillExamples = ["JavaScript", "Python", "React", "Node.js", "TypeScript", "MongoDB", "PostgreSQL", "Docker", "AWS", "Git", "REST APIs",
  "GraphQL", "HTML/CSS", "Tailwind", "Express.js", "Redis", "CI/CD", "Agile"];

export default function Resume() {
  const userId = useAuthStore((state) => state.authUser?._id);
  const youth = useAuthStore((state) => state.authUser?.eligibility?.ageBand === "teen");
  const [{ draft, unavailable }] = useState(() => {
    try { return { draft: readResumeDraft(localStorage, userId) }; }
    catch { return { unavailable: true }; }
  });
  const [step, setStep] = useState(0);
  const [font, setFont] = useState(resumeFonts.includes(draft?.font) ? draft.font : "Arial");
  const [theme, setTheme] = useState(resumeColors.some(([value]) => value === draft?.theme) ? draft.theme : "modern");
  const [template, setTemplate] = useState(templateStyles.some(([value]) => value === draft?.template) ? draft.template : "professional");
  const [data, setData] = useState(() => draft?.data || emptyResume());
  const [entryKeys, setEntryKeys] = useState(() => Object.fromEntries(sections.map(([section]) => [section, (draft?.data[section] || []).map((_, index) => index)])));
  const keyCounter = useRef(Math.max(...Object.values(entryKeys).map((keys) => keys.length)));
  const [skillText, setSkillText] = useState(draft?.data.skills.join(", ") ?? "");
  const [quickView, setQuickView] = useState(null);
  const [wide, setWide] = useState(() => matchMedia(splitPane).matches);
  const previewOpen = quickView ?? wide;
  useEffect(() => {
    const media = matchMedia(splitPane);
    const update = (event) => setWide(event.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  const [ideas, setIdeas] = useState(null);
  const [assistant, setAssistant] = useState(null);
  const assistantTrigger = useRef(null);
  const previewTrigger = useRef(null);
  const [matchOpen, setMatchOpen] = useState(null);
  const [undo, setUndo] = useState(null);
  const [message, setMessage] = useState(draft ? { text: "Your local draft was restored.", tone: "notice" } :
    unavailable ? { text: "The browser could not restore a local draft." } : null);
  const editorTitle = useRef(null);
  const printed = step === steps.length - 1;
  const previewTitle = useRef(null);

  function toggleQuickView() {
    const show = !previewOpen;
    setQuickView(show);
    if (show && !wide) requestAnimationFrame(() => previewTitle.current?.focus());
    if (!show && !wide) requestAnimationFrame(() => previewTrigger.current?.focus());
  }

  function openAssistant(event, selection) {
    assistantTrigger.current = event.currentTarget;
    setAssistant(selection);
  }

  function dismissAssistant() {
    setAssistant(null);
    requestAnimationFrame(() => assistantTrigger.current?.focus());
  }

  function navigate(next) {
    setStep(next);
    requestAnimationFrame(() => editorTitle.current?.focus());
  }

  function save() {
    try {
      writeResumeDraft(localStorage, userId, { data, font, theme, template });
      setMessage({ text: "Draft saved in this browser for your account.", tone: "success" });
    } catch {
      setMessage({ text: "Could not save the draft. Check your browser storage settings." });
    }
  }

  function setSkills(value) {
    setSkillText(value);
    setData((previous) => ({ ...previous, skills: value.split(",").map((skill) => skill.trim()).filter(Boolean) }));
  }
  function updateEntry(section, index, field, value) {
    setData((previous) => ({ ...previous, [section]: previous[section].map((entry, position) => position === index ? { ...entry, [field]: value } : entry) }));
  }
  function changeSummary(value) {
    setData((current) => ({ ...current, summary: value }));
    if (undo?.scope === "summary") setUndo(null);
  }
  function addEntry(section, fields) {
    const key = keyCounter.current++;
    setEntryKeys((previous) => ({ ...previous, [section]: [...previous[section], key] }));
    setData((previous) => ({ ...previous, [section]: [...previous[section], Object.fromEntries(fields.map(([field]) => [field, ""]))] }));
    requestAnimationFrame(() => document.getElementById(`resume-${section}-${key}-${fields[0][0]}`)?.focus());
  }
  function removeEntry(section, index) {
    if (undo?.section === section) setUndo(null);
    setEntryKeys((previous) => ({ ...previous, [section]: previous[section].filter((_, position) => position !== index) }));
    setData((previous) => ({ ...previous, [section]: previous[section].filter((_, position) => position !== index) }));
    requestAnimationFrame(() => document.getElementById(`resume-add-${section}`)?.focus());
  }

  function setAssistedValue(target, value) {
    if (target.scope === "summary") setData((current) => ({ ...current, summary: value }));
    else updateEntry(target.section, target.index, "description", value);
  }

  const missing = printed ? [
    !data.personalInfo.name.trim() && "name",
    !youth && ![data.personalInfo.email, data.personalInfo.phone].some((value) => value.trim()) && "email or phone",
    ![data.summary, ...data.skills, ...sections.flatMap(([section]) => data[section].flatMap(Object.values))].some((value) => value.trim()) && "at least one resume section",
  ].filter(Boolean) : [];
  const suggestions = step === 1 ? skillExamples.filter((skill) =>
    !data.skills.some((known) => known.toLowerCase().includes(skill.toLowerCase()))).slice(0, 6) : [];

  return <Page className="resume-page">
    <PageHeading className="pp-feature-heading pp-tone-violet" icon={FileText} label="Documents" title="Resume Studio" actions={<><Button variant="secondary" onClick={() => setMatchOpen(true)}><ScanSearch size={17} aria-hidden="true" /> Match a job</Button><Button variant="secondary" onClick={save}><Save size={17} aria-hidden="true" /> Save draft</Button></>}>
      Build your resume, review the document, and print it when you’re ready.
    </PageHeading>
    {youth && <Feedback tone="notice">Keep private contact, school and location details out of your practice resume and selected writing text. Drafts are stored in this browser.</Feedback>}
    <Feedback tone={message?.tone}>{message?.text}</Feedback>
    {undo && <div className="resume-applied pp-row"><span role="status"><Check size={17} aria-hidden="true" /> Suggestion applied.</span><Button variant="quiet" onClick={() => { setAssistedValue(undo, undo.original); setUndo(null); }}>Restore original</Button></div>}
    <nav className="resume-steps" aria-label="Resume editor steps">
      {steps.map(([label, Icon], index) => <button key={label} type="button" onClick={() => navigate(index)} aria-current={step === index ? "step" : undefined}>
        <span aria-hidden="true"><Icon size={19} /></span><strong>{label}</strong>
      </button>)}
    </nav>
    <div className={printed ? "resume-work-area resume-work-area--review" : "resume-work-area"}>
      <div className="resume-editor pp-stack">
        <h2 ref={editorTitle} tabIndex={-1} className="pp-work-h2">{steps[step][0]}</h2>
        {step === 0 && <>
          <Panel title="Document template" className="resume-template-panel"><div className="resume-templates" role="group" aria-label="Resume template">
            {templateStyles.map(([value, label, description]) => <button type="button" key={value} className="resume-template"
              aria-pressed={template === value} onClick={() => setTemplate(value)}>
              <span className={`resume-template-mark resume-template-mark--${value}`} aria-hidden="true"><i /><i /><i /></span>
              <span><strong>{label}</strong><small>{description}</small></span>
              {template === value && <Check className="resume-template-selected" size={16} aria-hidden="true" />}
            </button>)}
          </div></Panel>
          <Panel title="Typography and color"><div className="pp-form-grid">
            <SelectField label="Document font" value={font} onChange={(event) => setFont(event.target.value)}>
              {resumeFonts.map((value) => <option key={value}>{value}</option>)}
            </SelectField>
            <SelectField label="Document color" value={theme} onChange={(event) => setTheme(event.target.value)}>
              {resumeColors.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </SelectField>
          </div></Panel>
        </>}
        {step === 1 && <>
          <Panel title="Contact details"><div className="pp-form-grid">
            {contactFields.filter(([field]) => !youth || field === "name" || data.personalInfo[field]).map(([field, label, type, autoComplete]) => <TextField key={field} id={`resume-${field}`} label={label} type={type}
              autoComplete={autoComplete} value={data.personalInfo[field]} onChange={(event) => {
                const value = event.target.value;
                setData((previous) => ({ ...previous, personalInfo: { ...previous.personalInfo, [field]: value } }));
              }} />)}
          </div></Panel>
          <Panel title="Summary" className="resume-summary-panel" description="Describe the role you want and the experience you bring.">
            <div className="pp-stack"><TextArea id="resume-summary" label="Professional summary" rows={4} value={data.summary}
              onChange={(event) => changeSummary(event.target.value)} />
              <div className="pp-row resume-writing-actions">
                <Button variant="secondary" onClick={(event) => openAssistant(event, { scope: "summary", original: data.summary, source: summaryStarter(data) })}><Sparkles size={16} aria-hidden="true" /> Writing Assistant</Button>
                {data.summary.trim() && <Button variant="quiet" onClick={(event) => openAssistant(event, { scope: "summary", task: "summary-refine", original: data.summary, source: summaryStarter(data) })}>Polish summary</Button>}
                <Button variant="secondary" onClick={() => setIdeas(summaryTemplates(data))}>Show summary templates</Button>
                <Button variant="quiet" disabled={!data.summary} onClick={() => changeSummary("")}>Clear summary</Button>
              </div>
              {ideas && (ideas.length ? <div className="pp-sample-choices">{ideas.map((idea) => <button key={idea} type="button"
                onClick={() => { changeSummary(idea); setIdeas(null); }}>{idea}</button>)}</div> :
                <p role="status" className="pp-muted">Add skills, experience or education to generate a local suggestion from your entries.</p>)}
            </div>
          </Panel>
          <Panel title="Skills"><TextField id="resume-skills" label="Skills" hint="Separate skills with commas." value={skillText}
            onChange={(event) => setSkills(event.target.value)} />
            {suggestions.length > 0 && <div className="resume-skill-choices"><p className="pp-muted">Examples. Add only skills you have.</p><div className="pp-row">
              {suggestions.map((skill) => <Button key={skill} variant="quiet" onClick={() => setSkills([...data.skills, skill].join(", "))}>
                <Plus size={15} aria-hidden="true" />{skill}
              </Button>)}</div></div>}
          </Panel>
        </>}
        {step === 2 && sections.map(([section, title, singular, fields]) => <Panel key={section} title={title}
          actions={<Button id={`resume-add-${section}`} variant="secondary" onClick={() => addEntry(section, fields)}><Plus size={16} aria-hidden="true" /> Add {singular}</Button>}>
          {!data[section].length && <p className="pp-muted">No entries yet.</p>}
          {data[section].map((entry, index) => {
            const key = entryKeys[section][index];
            return <fieldset className="resume-entry" key={key}><legend>{index + 1}. {singular}</legend>
              <div className="pp-form-grid">{fields.map(([field, label]) => {
                const props = { id: `resume-${section}-${key}-${field}`, label, value: entry[field], onChange: (event) => {
                  updateEntry(section, index, field, event.target.value);
                  if (field === "description" && undo?.section === section && undo.index === index) setUndo(null);
                } };
                return field === "description" ? <div className="pp-wide" key={field}><TextArea rows={3} {...props} /></div> :
                  <TextField key={field} {...props} type={field === "link" ? "url" : "text"} />;
              })}</div>
              {section !== "education" && <Button className="resume-remove" variant="secondary" onClick={(event) => openAssistant(event, { scope: section === "projects" ? "project" : "experience", section, index, original: entry.description, source: entry.description })}><Sparkles size={16} aria-hidden="true" /> Polish description</Button>}
              <Button className="resume-remove" variant="quiet" onClick={() => removeEntry(section, index)} aria-label={`Remove ${singular} ${index + 1}`}>Remove</Button>
            </fieldset>;
          })}
        </Panel>)}
        {printed && <Panel title="Export your document" description="In the browser print dialog, select Save as PDF or choose a printer.">
          <div className="pp-stack">
            <p className="pp-muted">{missing.length ? `Consider adding ${missing.join(", ")} before exporting.` : "Your resume has a name, contact information and at least one section."}</p>
            <div className="pp-row"><Button onClick={() => window.print()}><Printer size={17} aria-hidden="true" /> Print / Save as PDF</Button></div>
          </div>
        </Panel>}
        <div className="resume-editor-actions">
          {step > 0 && <Button variant="secondary" onClick={() => navigate(step - 1)}>Previous</Button>}
          {!printed && <Button className="resume-next" onClick={() => navigate(step + 1)}>{step === 2 ? "Review document" : "Next"}</Button>}
          {!printed && <button ref={previewTrigger} type="button" className="pp-button pp-button--secondary resume-quick-preview" aria-expanded={previewOpen} aria-controls="resume-preview"
            onClick={toggleQuickView}><Eye size={16} aria-hidden="true" />{previewOpen ? "Hide preview" : "Quick Preview"}</button>}
        </div>
      </div>
      <section id="resume-preview" className={`resume-preview${previewOpen || printed ? " resume-preview--shown" : " resume-preview--hidden"}`} aria-label="Document preview">
        <div className="resume-preview-bar"><h2 ref={previewTitle} tabIndex={-1}><FileText size={17} aria-hidden="true" /> {printed ? "Final document" : "Live preview"}</h2>
          <div className="pp-row"><Badge>A4</Badge>{printed && !missing.length && <Check size={17} aria-label="Basic details present" />}
            {!printed && !wide && <Button variant="quiet" onClick={toggleQuickView}>Back to editor</Button>}</div></div>
        {(previewOpen || printed) && <ResumeDocument data={data} template={template} theme={theme} font={font} printable={printed} />}
      </section>
    </div>
    <Suspense fallback={<LoadingState>Loading resume tools…</LoadingState>}>
      {assistant && <ResumeAssistant open scope={assistant.scope} initialTask={assistant.task} source={assistant.source} original={assistant.original} onDismiss={dismissAssistant}
        onApply={(value) => { setAssistedValue(assistant, value); setUndo(assistant); dismissAssistant(); }} />}
      {matchOpen !== null && <JobMatch open={matchOpen} onDismiss={() => setMatchOpen(false)} draft={data} />}
    </Suspense>
  </Page>;
}
