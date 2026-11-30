import { useMemo, useState } from "react";
import PropTypes from "prop-types";
import { ScanSearch } from "lucide-react";
import { Button, TextField } from "../../public-site/Primitives.jsx";
import { Badge, Dialog, Progress, TextArea } from "../../workspace/WorkspaceUi.jsx";
import { matchJob, resumeMatchText } from "../../lib/jobMatching.js";

function requirementLabel({ label, years, professional }) {
  const details = [years && `${years}+ ${years === 1 ? "year" : "years"}`, professional && "professional"].filter(Boolean);
  return details.length ? `${label} (${details.join(" · ")})` : label;
}

export default function JobMatch({ open, onDismiss, draft }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [result, setResult] = useState(null);
  const [source, setSource] = useState(null);
  const resume = useMemo(() => open ? resumeMatchText(draft) : "", [draft, open]);
  const outdated = source && (source.resume !== resume || source.description !== description || source.title !== title);
  return <Dialog open={open} title="Resume and job description match" className="pp-match-dialog" initialFocus="#match-description" onDismiss={onDismiss}>
    <form className="pp-stack" onSubmit={(event) => {
      event.preventDefault();
      setResult(matchJob(resume, description, title));
      setSource({ resume, description, title });
    }}>
      <p className="pp-muted">Compare your resume with recognized skills and qualifications. Analysis stays in this browser. The job description clears when you leave or reload Resume Studio.</p>
      <TextField id="match-title" label="Target job title (optional)" value={title} maxLength={160} onChange={(event) => setTitle(event.target.value)} />
      <TextArea id="match-description" label="Job description" value={description} required maxLength={15000} rows={5} onChange={(event) => setDescription(event.target.value)} />
      <div><Button type="submit" disabled={!description.trim()}><ScanSearch size={17} aria-hidden="true" /> {result ? "Analyze again" : "Analyze keywords"}</Button></div>
      {outdated && <p className="pp-muted" role="status">Inputs changed. Analyze again to update the comparison.</p>}
      {result && !outdated && <div className="pp-stack" aria-live="polite">
        {result.coverage === null ? <p>{result.optional.length ? "Only preferred terms were recognized." : "No supported keywords were detected. Try the technical requirements section of the description."}</p> : <>
          <div><div className="pp-progress-meta"><strong>Recognized keyword coverage</strong><span>{result.coverage}%</span></div>
            <Progress value={result.coverage} label="Recognized keyword coverage" /></div>
          <p className="pp-muted">{result.matched.length} supported of {result.keywords.length} recognized required or unclassified terms.</p>
          <div className="pp-assistant-compare">
            <section><h3>Evidence found</h3><div className="pp-badges">{result.matched.length ? result.required.filter((item) => item.supported).map((item) => <Badge tone="success" key={item.label}>{requirementLabel(item)}</Badge>) : "None detected"}</div></section>
            <section><h3>Evidence missing or unclear</h3><div className="pp-badges">{result.missing.length ? result.required.filter((item) => !item.supported).map((item) => <Badge tone="warning" key={item.label}>{requirementLabel(item)}</Badge>) : "All recognized terms supported"}</div></section>
          </div>
        </>}
        {result.optional.length > 0 && <section><h3>Preferred criteria</h3><div className="pp-badges">
          {result.optional.map((item) => <Badge tone={item.supported ? "success" : "neutral"} key={item.label}>
            {requirementLabel(item)} · {item.supported ? "evidence found" : "evidence unclear"}
          </Badge>)}
        </div></section>}
        <p className="pp-muted">Review the full job description yourself. The checker recognizes a limited set of phrases and cannot establish hiring eligibility.</p>
      </div>}
    </form>
  </Dialog>;
}
JobMatch.propTypes = { open: PropTypes.bool.isRequired, onDismiss: PropTypes.func.isRequired, draft: PropTypes.object.isRequired };
