import { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { ArrowRight, Check, FileText, LockKeyhole, Sparkles } from "lucide-react";
import { axiosInstance, requestError } from "../../lib/axios.js";
import { Button, Feedback, LoadingLabel, TextField } from "../../public-site/Primitives.jsx";
import { Dialog, SelectField, TextArea } from "../../workspace/WorkspaceUi.jsx";

const labels = { summary: "Draft a summary from supplied facts", "summary-refine": "Polish this summary", experience: "Polish these experience bullets", project: "Polish this project description" };
function writingError(error) {
  const status = error.response?.status;
  if (status === 401) return "Your session ended. Sign in again to continue.";
  if (status === 429) return "You’ve reached a temporary request limit. Wait before trying again, or use local wording.";
  if (status === 504 || error.code === "ECONNABORTED") return "The suggestion took too long. Try again or use local wording.";
  if (status >= 500) return "AI suggestions are temporarily unavailable. Try again or use local wording.";
  return requestError(error, "The assistant could not create a suggestion. Check your connection and try again.");
}

export default function ResumeAssistant({ open, scope, initialTask = scope, source, original, onDismiss, onApply }) {
  const [task, setTask] = useState(initialTask);
  const [role, setRole] = useState("");
  const [facts, setFacts] = useState(initialTask === "summary-refine" ? original : source);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pendingProvider, setPending] = useState(null);
  const pending = Boolean(pendingProvider);
  const [options, setOptions] = useState(null);
  const [consent, setConsent] = useState(false);
  const [adultConfirmed, setAdultConfirmed] = useState(false);
  const request = useRef(null);

  const hosted = options?.provider === "hosted";
  const hostedTooLong = hosted && facts.length > options.maxInput;
  const sendsExternally = hosted && consent && adultConfirmed && !hostedTooLong;
  const localTooLong = facts.length > 12000;
  useEffect(() => {
    const controller = new AbortController();
    axiosInstance.get("/resume/assistant", { signal: controller.signal, timeout: 5000 })
      .then(({ data }) => { if (!controller.signal.aborted) setOptions(data); })
      .catch(() => { if (!controller.signal.aborted) setOptions({ provider: "local", tasks: [] }); });
    return () => controller.abort();
  }, []);
  useEffect(() => () => request.current?.abort(), []);

  function selectText(text) {
    setFacts(text);
    setConsent(false);
    setResult(null);
    setError("");
    setNotice("");
  }

  async function generate(provider) {
    if (request.current || !facts.trim() || localTooLong || (provider !== "local" && !sendsExternally)) return;
    setConsent(false);
    setError("");
    setResult(null);
    setNotice("");
    setPending(provider);
    const controller = new AbortController();
    request.current = controller;
    try {
      const body = provider === "local" ? { text: facts, task, role, provider } :
        { text: facts, task, provider, consent, adultConfirmed };
      const { data } = await axiosInstance.post("/resume/summarize", body, { signal: controller.signal, timeout: 21000 });
      if (request.current === controller && !controller.signal.aborted) {
        if (typeof data?.summary !== "string" || !data.summary.trim()) throw new Error("Missing suggestion");
        setResult({ summary: data.summary, provider });
      }
    } catch (error) {
      if (request.current === controller && !controller.signal.aborted) {
        if (provider === "hosted" && error.response?.status === 403) {
          setOptions({ provider: "local" });
          setConsent(false);
        }
        setError(provider === "local"
          ? requestError(error, "Local wording is unavailable. Try again or use the summary templates.")
          : writingError(error));
      }
    } finally {
      if (request.current === controller) {
        request.current = null;
        setPending(null);
      }
    }
  }
  function dismiss() {
    request.current?.abort();
    onDismiss();
  }
  function cancelRequest() {
    request.current?.abort();
    request.current = null;
    setPending(null);
    setNotice("Request canceled. Your selected text is still here.");
  }

  return <Dialog open={open} title="PathPilot Writing Assistant" icon={Sparkles} className="pp-assistant-dialog" initialFocus="#assistant-facts" onDismiss={dismiss}>
    <form onSubmit={(event) => { event.preventDefault(); void generate("local"); }} className="pp-stack pp-assistant-form" aria-busy={pending}>
      {scope === "summary" && <SelectField label="Assistance action" value={task} disabled={pending} onChange={(event) => {
        const action = event.target.value;
        setTask(action); selectText(action === "summary" ? source : original);
      }}><option value="summary">{labels.summary}</option><option value="summary-refine">{labels["summary-refine"]}</option></SelectField>}
      {scope !== "summary" && <p className="pp-assistant-task"><FileText size={16} aria-hidden="true" />{labels[scope]}</p>}
      {task === "summary" && <details className="pp-assistant-role"><summary>Prioritize local wording for a target role</summary>
        <TextField id="assistant-role" label="Target role (optional)" value={role} maxLength={100}
          disabled={pending} onChange={(event) => { setRole(event.target.value); setResult(null); setError(""); setNotice(""); }} />
      </details>}
      <TextArea id="assistant-facts" label="Selected resume text" value={facts} maxLength={12000} required disabled={pending} rows={4}
        aria-describedby={hosted ? "assistant-selection-limit" : undefined} onChange={(event) => selectText(event.target.value)}>
        {hosted && <p className="pp-assistant-selection-meta" id="assistant-selection-limit">
          <span data-over-limit={hostedTooLong}>{facts.length.toLocaleString()} / {options.maxInput.toLocaleString()} characters for AI</span>
          {hostedTooLong && <span>Shorten the excerpt or use local wording.</span>}
        </p>}
      </TextArea>
      {!facts.trim() && <p className="pp-muted">Add one complete sentence about work you did, tools you used or a result you can verify.</p>}
      {options?.provider === "local" && <p className="pp-muted" role="status">Hosted AI is unavailable here. You can still refine your draft with local wording.</p>}
      {hosted && <section className="pp-assistant-privacy" aria-labelledby="assistant-privacy-title">
        <h3 id="assistant-privacy-title"><LockKeyhole size={16} aria-hidden="true" /> External processing</h3>
        <p className="pp-muted">AI suggestions are available. Confirm your eligibility and choose whether to share this excerpt.</p>
        <p id="assistant-privacy" className="pp-muted">PathPilot extracts resume statements from the excerpt above and sends them to GroqCloud to generate a suggestion. Remove names, contact details, private links and confidential information. Use local wording for excerpts you don’t want to share.</p>
        <label className="pp-row"><input type="checkbox" checked={adultConfirmed} disabled={pending}
          onChange={(event) => { setAdultConfirmed(event.target.checked); setConsent(false); setResult(null); }} /> I am 18 or older</label>
        <label className="pp-row"><input type="checkbox" aria-describedby="assistant-privacy" checked={consent}
          disabled={pending || !adultConfirmed || !facts.trim() || hostedTooLong}
          onChange={(event) => { setConsent(event.target.checked); setResult(null); setError(""); setNotice(""); }} /> Share this excerpt for an AI suggestion</label>
      </section>}
      <Feedback>{localTooLong ? "Shorten the selection to 12,000 characters." : error}</Feedback>
      {notice && <Feedback tone="notice">{notice}</Feedback>}
      {pending && <div className="pp-assistant-progress" role="status">
        <LoadingLabel>{pendingProvider !== "local" ? "Generating a suggestion…" : "Refining wording…"}</LoadingLabel>
        <span className="pp-muted">Your draft stays as it is while this runs.</span>
      </div>}
      {result && <div className="pp-assistant-compare" role="status">
        <section><h3><FileText size={16} aria-hidden="true" /> Current content</h3><p>{original || "This field is empty."}</p></section>
        <section><h3><Check size={16} aria-hidden="true" /> {result.provider === "hosted" ? "AI-generated suggestion" : "Suggested wording"}</h3>
          <p>{result.summary}</p>
          {result.summary === original && <small className="pp-muted">This matches the current field.</small>}
        </section>
      </div>}
      <p className="pp-hint pp-assistant-local">Local wording uses editing rules on PathPilot’s server. Review and apply any suggestion when you’re ready.</p>
      <div className="pp-dialog-actions">
        <Button variant="quiet" onClick={pending ? cancelRequest : dismiss}>{pending ? "Cancel request" : result ? "Reject suggestion" : "Close"}</Button>
        <Button variant={hosted || result ? "secondary" : "primary"} onClick={() => void generate("local")} disabled={pending || localTooLong || !facts.trim()}>
          <ArrowRight size={16} aria-hidden="true" />Use local wording
        </Button>
        {hosted && <Button onClick={() => void generate("hosted")} variant={result ? "secondary" : "primary"} disabled={pending || !sendsExternally || !facts.trim()}>
          <Sparkles size={16} aria-hidden="true" />{sendsExternally && (result || error) ? "Try AI again" : "Get AI suggestion"}
        </Button>}
        {result && <Button disabled={result.summary === original} onClick={() => onApply(result.summary)}>Apply suggestion</Button>}
      </div>
    </form>
  </Dialog>;
}
ResumeAssistant.propTypes = { open: PropTypes.bool.isRequired, scope: PropTypes.string.isRequired, source: PropTypes.string.isRequired,
  initialTask: PropTypes.string, original: PropTypes.string.isRequired, onDismiss: PropTypes.func.isRequired, onApply: PropTypes.func.isRequired };
