import { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { Sparkles } from "lucide-react";
import { axiosInstance, requestError } from "../lib/axios.js";
import { Button, Feedback, LoadingLabel, TextField } from "../public-site/Primitives.jsx";
import { Dialog, SelectField, TextArea } from "../workspace/WorkspaceUi.jsx";

const labels = { summary: "Draft a summary from supplied facts", "summary-refine": "Polish this summary", experience: "Polish these experience bullets", project: "Polish this project description" };
export default function ResumeAssistant({ open, scope, source, original, onDismiss, onApply }) {
  const [task, setTask] = useState(scope === "summary" ? "summary" : scope);
  const [role, setRole] = useState("");
  const [facts, setFacts] = useState(source);
  const [result, setResult] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const request = useRef(null);

  useEffect(() => () => request.current?.abort(), []);
  async function generate(event) {
    event.preventDefault();
    setError("");
    setResult("");
    setPending(true);
    const controller = new AbortController();
    request.current = controller;
    try {
      const { data } = await axiosInstance.post("/resume/summarize", { text: facts, task, role }, { signal: controller.signal, timeout: 16000 });
      if (!controller.signal.aborted) setResult(data.summary);
    } catch (error) {
      if (!controller.signal.aborted) setError(error.response?.status === 503 ?
        "The AI provider is unavailable. You can continue editing or use the local summary templates." :
        requestError(error, "The provider could not create a suggestion. Try again."));
    } finally {
      if (!controller.signal.aborted) setPending(false);
    }
  }
  function dismiss() {
    request.current?.abort();
    onDismiss();
  }

  return <Dialog open={open} title="Resume writing assistant" onDismiss={dismiss}>
    <form onSubmit={generate} className="pp-stack">
      <p className="pp-muted">Generating a suggestion sends the text below to Hugging Face. Remove names, addresses and other details you prefer to keep private. PathPilot builds suggestions from the text you supply.</p>
      {scope === "summary" && <SelectField label="Assistance action" value={task} disabled={pending} onChange={(event) => {
        const action = event.target.value;
        setTask(action); setFacts(action === "summary" ? source : original); setResult(""); setError("");
      }}><option value="summary">{labels.summary}</option><option value="summary-refine">{labels["summary-refine"]}</option></SelectField>}
      {scope !== "summary" && <p className="pp-muted">{labels[scope]}</p>}
      {task === "summary" && <TextField id="assistant-role" label="Target role (optional)" hint="Used locally on the server to prioritize supplied facts for a new summary." value={role} maxLength={100}
        disabled={pending} onChange={(event) => { setRole(event.target.value); setResult(""); }} />}
      <TextArea id="assistant-facts" label="Text to send" value={facts} maxLength={1800} required disabled={pending} rows={4}
        onChange={(event) => { setFacts(event.target.value); setResult(""); }} />
      {!facts.trim() && <p className="pp-muted">Add one complete sentence about work you did, tools you used or a result you can verify.</p>}
      <Feedback>{error}</Feedback>
      {result && <div className="pp-assistant-compare">
        <section><h3>Current content</h3><p>{original || "This field is empty."}</p></section>
        <section><h3>Suggested wording</h3><p>{result}</p></section>
      </div>}
      <div className="pp-dialog-actions">
        <Button variant="quiet" onClick={dismiss}>{pending ? "Cancel request" : result ? "Reject suggestion" : "Close"}</Button>
        <Button type="submit" variant={result ? "secondary" : "primary"} disabled={pending || !facts.trim()}>
          {pending ? <LoadingLabel>Generating…</LoadingLabel> : <><Sparkles size={16} aria-hidden="true" />{result || error ? "Try again" : "Generate suggestion"}</>}
        </Button>
        {result && <Button onClick={() => onApply(result)}>Apply suggestion</Button>}
      </div>
    </form>
  </Dialog>;
}
ResumeAssistant.propTypes = { open: PropTypes.bool.isRequired, scope: PropTypes.string.isRequired, source: PropTypes.string.isRequired,
  original: PropTypes.string.isRequired, onDismiss: PropTypes.func.isRequired, onApply: PropTypes.func.isRequired };
