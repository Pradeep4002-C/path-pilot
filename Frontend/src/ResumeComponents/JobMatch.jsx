import { useState } from "react";
import PropTypes from "prop-types";
import { ScanSearch } from "lucide-react";
import { Button, TextField } from "../public-site/Primitives.jsx";
import { Badge, Dialog, Progress, TextArea } from "../workspace/WorkspaceUi.jsx";
import { matchJob } from "../lib/jobMatching.js";

export default function JobMatch({ open, onDismiss, resume }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [result, setResult] = useState(null);
  const [source, setSource] = useState(null);
  const outdated = source && (source.resume !== resume || source.description !== description || source.title !== title);
  return <Dialog open={open} title="Resume and job description match" onDismiss={onDismiss}>
    <form className="pp-stack" onSubmit={(event) => {
      event.preventDefault();
      setResult(matchJob(resume, description, title));
      setSource({ resume, description, title });
    }}>
      <p className="pp-muted">Compare your current resume against a supported skills and phrases catalog. Analysis runs in this browser. The description is kept only while this editor is open.</p>
      <TextField id="match-title" label="Target job title (optional)" value={title} maxLength={160} onChange={(event) => setTitle(event.target.value)} />
      <TextArea id="match-description" label="Job description" value={description} required maxLength={15000} rows={5} onChange={(event) => setDescription(event.target.value)} />
      <div><Button type="submit" disabled={!description.trim()}><ScanSearch size={17} aria-hidden="true" /> {result ? "Analyze again" : "Analyze keywords"}</Button></div>
      {outdated && <p className="pp-muted" role="status">Inputs changed. Analyze again to update the comparison.</p>}
      {result && !outdated && <div className="pp-stack" aria-live="polite">
        {result.coverage === null ? <p>No supported keywords were detected. Try the technical requirements section of the description.</p> : <>
          <div><div className="pp-progress-meta"><strong>Recognized keyword coverage</strong><span>{result.coverage}%</span></div>
            <Progress value={result.coverage} label="Recognized keyword coverage" /></div>
          <p className="pp-muted">{result.matched.length} matched of {result.keywords.length} unique recognized terms. This comparison measures wording overlap, with no prediction of hiring outcomes.</p>
          <div className="pp-assistant-compare">
            <section><h3>Found in your resume</h3><div className="pp-badges">{result.matched.length ? result.matched.map((term) => <Badge tone="success" key={term}>{term}</Badge>) : "None detected"}</div></section>
            <section><h3>Absent from resume text</h3><div className="pp-badges">{result.missing.length ? result.missing.map((term) => <Badge tone="warning" key={term}>{term}</Badge>) : "All recognized terms found"}</div></section>
          </div>
          <p className="pp-muted">If you have experience with an absent term, add a specific example. Otherwise, use the requirement as a learning goal.</p>
        </>}
      </div>}
    </form>
  </Dialog>;
}
JobMatch.propTypes = { open: PropTypes.bool.isRequired, onDismiss: PropTypes.func.isRequired, resume: PropTypes.string.isRequired };
