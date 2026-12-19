import { useRef, useState } from "react";
import { ArrowRight, Check, ClipboardList, FileText, MessageSquare, Target, Video } from "lucide-react";
import { ButtonLink, Container, SectionHeading } from "../public-site/Primitives.jsx";
import ProductIllustration from "../public-site/ProductIllustration.jsx";
import { useAuthStore } from "../store/useAuthStore.js";

const capabilities = [
  { id: "goals", title: "Goal tracking", Icon: Target, text: "Set preparation goals, choose a target and make progress visible.", demo: "/goalsdemo", workspace: "/goals", action: "Explore goal tracking" },
  { id: "resume", title: "Resume builder", Icon: FileText, text: "Turn your own experience into an editable, printable resume.", demo: "/resume-demo", workspace: "/resume", action: "Explore the resume builder" },
  { id: "community", title: "Community discussions", Icon: MessageSquare, text: "Eligible adults can exchange advice and share questions when discussions are available.", demo: "/#showcase", workspace: "/community", action: "Explore community" },
  { id: "calls", title: "Peer video calls", Icon: Video, text: "Eligible adults can practice with a partner in a one-to-one meeting when calls are available.", demo: "/interviews", workspace: "/videocall", action: "Explore interview practice" },
];

const workflow = [
  { Icon: ClipboardList, title: "Plan your preparation", text: "Turn the work ahead into manageable goals." },
  { Icon: FileText, title: "Build your resume", text: "Put your experience into a document you can review and print." },
  { Icon: Video, title: "Practice with peers", text: "Find feedback in a discussion or practice in a call." },
  { Icon: Target, title: "Track your progress", text: "Record what you’ve finished and choose your next priority." },
];

const benefits = [
  { title: "Keep preparation in one place", text: "Move between your goals, resume and peer practice without starting over." },
  { title: "Make progress visible", text: "Set targets and track the work you’ve actually completed." },
  { title: "Learn with other students", text: "Ask a question, share what worked or arrange a one-to-one practice session." },
];

function Showcase() {
  const [selected, setSelected] = useState(0);
  const tabRefs = useRef([]);
  const feature = capabilities[selected];

  function navigateTabs(event, index) {
    const count = capabilities.length;
    const next = {
      ArrowRight: (index + 1) % count, ArrowLeft: (index - 1 + count) % count,
      ArrowDown: (index + 1) % count, ArrowUp: (index - 1 + count) % count,
      Home: 0, End: count - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setSelected(next);
    tabRefs.current[next]?.focus();
  }

  return <section className="pp-section pp-showcase-section" id="showcase" aria-labelledby="showcase-heading">
    <Container>
      <SectionHeading id="showcase-heading" label="Product preview" title="A look inside the workspace.">
        Explore examples of the tools you’ll use to prepare.
      </SectionHeading>
      <div className="pp-showcase">
        <div className="pp-showcase-menu" role="tablist" aria-orientation="vertical" aria-label="Workspace examples">
          {capabilities.map(({ id, title, Icon, text }, index) => <button
            key={id} type="button" id={`tab-${id}`} role="tab" aria-controls="showcase-panel"
            aria-selected={selected === index} tabIndex={selected === index ? 0 : -1} data-feature={id}
            ref={(node) => { tabRefs.current[index] = node; }}
            onClick={() => setSelected(index)} onKeyDown={(event) => navigateTabs(event, index)}
          >
            <Icon size={19} aria-hidden="true" />
            <span><strong>{title}</strong><small>{text}</small></span>
          </button>)}
        </div>
        <div className="pp-showcase-panel" role="tabpanel" id="showcase-panel" aria-labelledby={`tab-${feature.id}`} tabIndex={0}>
          <ProductIllustration key={feature.id} example={feature.id} />
        </div>
      </div>
    </Container>
  </section>;
}

export default function LandingPage() {
  const authUser = useAuthStore((state) => state.authUser);
  const start = authUser ? "/user" : "/signup";
  const startLabel = authUser ? "Open your workspace" : "Create your account";

  return <>
    <section className="pp-hero">
      <Container className="pp-hero-grid">
        <div className="pp-hero-copy">
          <p className="pp-overline pp-hero-label"><span aria-hidden="true" /> Placement preparation</p>
          <h1>Your future starts<br className="pp-hero-break" /> with a <em>plan.</em></h1>
          <p className="pp-hero-description">A focused workspace to set your goals, build your resume and practice with peers before your next opportunity.</p>
          <div className="pp-hero-actions">
            <ButtonLink to={start} className="pp-gradient-action">{startLabel}<ArrowRight size={17} aria-hidden="true" /></ButtonLink>
            <ButtonLink to="/#showcase" variant="secondary">Explore the workspace</ButtonLink>
          </div>
        </div>
        <div className="pp-hero-art">
          <div className="pp-hero-waypoints" aria-hidden="true">
            <span><Target size={21} /></span>
            <span><FileText size={21} /></span>
            <span><Video size={21} /></span>
          </div>
          <ProductIllustration hero />
        </div>
      </Container>
    </section>

    <section className="pp-section pp-capabilities" id="capabilities" aria-labelledby="capabilities-heading">
      <Container className="pp-capabilities-layout">
        <SectionHeading id="capabilities-heading" label="Core tools" title="Tools for each part of preparation.">
          Organize the work, then build confidence one step at a time.
        </SectionHeading>
        <div className="pp-capability-grid">
          {capabilities.map(({ id, title, Icon, text, demo, workspace, action }) => <article className="pp-card" key={id} data-feature={id}>
            <span className="pp-feature-icon"><Icon size={20} aria-hidden="true" /></span>
            <h3>{title}</h3>
            <p>{text}</p>
            <ButtonLink to={authUser?.eligibility?.workspace && (!["/community", "/videocall"].includes(workspace) || authUser.eligibility.collaboration) ? workspace : demo} variant="quiet" className="pp-card-link">{action}<ArrowRight size={15} aria-hidden="true" /></ButtonLink>
          </article>)}
        </div>
      </Container>
    </section>

    <section className="pp-section pp-workflow-section" aria-labelledby="workflow-heading">
      <Container>
        <SectionHeading id="workflow-heading" label="Preparation workflow" title="From first goal to next interview." />
        <ol className="pp-workflow">
          {workflow.map(({ Icon, title, text }) => <li key={title}>
            <span className="pp-workflow-icon"><Icon size={20} aria-hidden="true" /></span>
            <h3>{title}</h3><p>{text}</p>
          </li>)}
        </ol>
      </Container>
    </section>

    <Showcase />

    <section className="pp-section pp-why" aria-labelledby="why-heading">
      <Container className="pp-why-grid">
        <SectionHeading id="why-heading" label="Why PathPilot" title="A clearer way to get ready." />
        <ul className="pp-benefits">
          {benefits.map(({ title, text }) => <li key={title}>
            <span className="pp-benefit-icon"><Check size={18} aria-hidden="true" /></span>
            <div><h3>{title}</h3><p>{text}</p></div>
          </li>)}
        </ul>
      </Container>
    </section>

    <Container className="pp-final-wrap">
      <section className="pp-final" aria-labelledby="final-heading">
        <div>
          <h2 id="final-heading">Make your next move.</h2>
          <p>Start with a goal, a resume or a practice session.</p>
        </div>
        <ButtonLink to={start}>{startLabel}</ButtonLink>
      </section>
    </Container>
  </>;
}
