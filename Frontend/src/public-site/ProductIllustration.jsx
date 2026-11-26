import { Check, ClipboardList, FileText, MessageSquare, Mic, Video } from "lucide-react";
import PropTypes from "prop-types";

const tasks = [
  ["Draft resume summary", "Resume", true],
  ["Review common interview questions", "Interview", true],
  ["Set up a peer practice call", "Practice", false],
  ["Update project examples", "Portfolio", false],
];

export function GoalIllustration() {
  return <div className="pp-demo-goals">
    <div className="pp-demo-title">
      <div><p>WORKSPACE</p><strong>Placement preparation</strong></div>
      <span className="pp-demo-status"><span /> In progress</span>
    </div>
    <div className="pp-demo-progress">
      <div><span>Preparation progress</span><strong>2 of 4 complete</strong></div>
      <div className="pp-progress-track"><span /></div>
    </div>
    <ul className="pp-demo-tasks">
      {tasks.map(([task, category, done]) => <li key={task}>
        <span className={`pp-task-check${done ? " pp-task-check--done" : ""}`}>{done && <Check size={12} />}</span>
        <span>{task}</span><small>{category}</small>
      </li>)}
    </ul>
  </div>;
}

function ResumeIllustration() {
  return <div className="pp-demo-resume">
    <div className="pp-demo-palette">
      <span><FileText size={16} /> Resume editor</span>
      <span className="pp-demo-status"><span /> Preview</span>
    </div>
    <div className="pp-demo-paper">
      <strong>Jamie Patel</strong><p>Sample resume</p>
      <div className="pp-paper-rule" />
      <b>Projects</b>
      <span>Campus events calendar</span>
      <div className="pp-paper-line" /><div className="pp-paper-line pp-paper-line--short" />
      <b>Skills</b>
      <span>React · Git · Team collaboration</span>
      <div className="pp-paper-line pp-paper-line--half" />
    </div>
  </div>;
}

function CommunityIllustration() {
  return <div className="pp-demo-discussion">
    <div className="pp-demo-title">
      <div><p>COMMUNITY</p><strong>Preparing for interviews</strong></div>
      <MessageSquare size={19} />
    </div>
    <div className="pp-demo-message"><span className="pp-avatar">J</span><div><strong>Jamie</strong><p>How do you decide which projects to talk about?</p></div></div>
    <div className="pp-demo-message"><span className="pp-avatar pp-avatar--alternate">A</span><div><strong>Alex</strong><p>I pick one where I can explain what I did and what I learned.</p></div></div>
  </div>;
}

function CallIllustration() {
  return <div className="pp-demo-call">
    <div className="pp-demo-title">
      <div><p>PRACTICE ROOM</p><strong>Peer mock interview</strong></div>
      <Video size={19} />
    </div>
    <div className="pp-demo-tiles">
      <div><span className="pp-avatar">J</span><small>Jamie</small></div>
      <div><span className="pp-avatar pp-avatar--alternate">A</span><small>Alex</small></div>
    </div>
    <div className="pp-demo-call-controls"><span><Mic size={15} /></span><span><Video size={15} /></span></div>
  </div>;
}

const examples = { goals: GoalIllustration, resume: ResumeIllustration, community: CommunityIllustration, calls: CallIllustration };

export default function ProductIllustration({ example = "goals", hero = false }) {
  const Example = examples[example];
  return <figure className={`pp-product-frame${hero ? " pp-product-frame--hero" : ""}`}>
    <figcaption>
      <span className="pp-window-dots" aria-hidden="true"><i /><i /><i /></span>
      <span>{hero ? "Example workspace" : "Product example"}</span>
    </figcaption>
    <div className="pp-demo-shell">
      {hero && <div className="pp-demo-rail" aria-hidden="true">
        <img src="/pathpilot.svg" width="23" height="23" alt="" />
        <span><ClipboardList size={17} /></span><FileText size={17} /><MessageSquare size={17} /><Video size={17} />
      </div>}
      <Example />
    </div>
  </figure>;
}
ProductIllustration.propTypes = { example: PropTypes.oneOf(Object.keys(examples)), hero: PropTypes.bool };
