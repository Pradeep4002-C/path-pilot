import { useState } from "react";
import { Library, BookOpen, ClipboardCheck, MessagesSquare, Video } from "lucide-react";
import { useAuthStore } from "../store/useAuthStore.js";
import { ButtonLink } from "../public-site/Primitives.jsx";
import { Badge, Page, PageHeading, Panel } from "../workspace/WorkspaceUi.jsx";

const sections = [[BookOpen, "Prepare"], [Video, "Peer practice"], [ClipboardCheck, "Example feedback"]];

export default function InterviewsPage() {
  const [current, setCurrent] = useState(0);
  const collaboration = useAuthStore((state) => state.authUser?.eligibility?.collaboration);
  return <Page className="pp-interview-page">
    <PageHeading className="pp-feature-heading pp-tone-blue" icon={MessagesSquare} label="Practice" title="Interview preparation" actions={<><ButtonLink variant="secondary" to="/interviews/questions"><Library size={17} aria-hidden="true" /> Question bank</ButtonLink>{collaboration && <ButtonLink to="/videocall"><Video size={17} aria-hidden="true" /> Open practice calls</ButtonLink>}</>}>
      Plan your preparation, rehearse with a peer, and learn what useful feedback looks like.
    </PageHeading>
    <div className="pp-sample-layout">
      <Panel title="Practice guide" className="pp-interview-modes"><div className="pp-sample-choices" role="group" aria-label="Interview guide sections">
        {sections.map(([Icon, title], index) => <button type="button" key={title} aria-pressed={current === index} aria-controls="interview-section" onClick={() => setCurrent(index)}>
          <span className="pp-row"><Icon size={17} aria-hidden="true" />{title}</span>
        </button>)}
      </div></Panel>
      <div id="interview-section" className="pp-stack">
        {current === 0 && <>
          <Panel title="Build a preparation plan" className="pp-work-copy"><ol className="pp-guide-steps">
            <li><strong>Research the team.</strong> Read the role description and identify two priorities to ask about.</li>
            <li><strong>Choose your examples.</strong> Pick a project you can explain from problem to outcome.</li>
            <li><strong>Rehearse with a peer.</strong> Share the role and a short list of questions before your call.</li>
          </ol></Panel>
          <Panel title="Software engineering practice prompt" actions={<Badge>Illustrative</Badge>} className="pp-work-copy">
            <p>Describe a project where you had to make a trade-off. What options did you consider, and what would you change next time?</p>
          </Panel>
        </>}
        {current === 1 && <Panel title="Run a peer interview" className="pp-work-copy">
          <p>Create a one-to-one call and send the meeting ID to your partner. Use screen sharing to walk through a project or use chat for notes.</p>
          <ul><li>Give the candidate time to think aloud.</li><li>Switch roles halfway through the session.</li><li>End with one strength and one concrete improvement.</li></ul>
          {collaboration ? <ButtonLink variant="secondary" to="/videocall">Start or join a practice call</ButtonLink> : <p className="pp-muted">Practice calls are for eligible adult accounts when enabled. You can use the sample guide without joining a call.</p>}
        </Panel>}
        {current === 2 && <Panel title="Give specific feedback" actions={<Badge>Illustrative</Badge>} className="pp-work-copy">
          <p>These sample notes show how a peer can describe a strength and suggest a next step.</p>
          <blockquote>“You explained the technical trade-off clearly. Next time, include a specific result when you describe the project’s impact.”</blockquote>
          <ul><li><strong>Communication</strong> · Explain your role and the context before going into detail.</li>
            <li><strong>Technical depth</strong> · Say why you chose that approach.</li><li><strong>Problem solving</strong> · Outline how you checked the result.</li></ul>
        </Panel>}
      </div>
    </div>
  </Page>;
}
