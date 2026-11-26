import { ClipboardList, FileText, MessagesSquare } from "lucide-react";
import PropTypes from "prop-types";
import { Container } from "./Primitives.jsx";

const steps = [
  { Icon: ClipboardList, title: "Set a goal", detail: "Break preparation into clear tasks." },
  { Icon: FileText, title: "Build your resume", detail: "Bring your experience into focus." },
  { Icon: MessagesSquare, title: "Practice with peers", detail: "Get more comfortable before interviews." },
];

export default function AuthLayout({ title, description, children }) {
  return <Container className="pp-auth">
    <section className="pp-auth-form-panel" aria-labelledby="auth-heading">
      <div className="pp-auth-intro">
        <h1 id="auth-heading">{title}</h1>
        <p>{description}</p>
      </div>
      {children}
    </section>
    <aside className="pp-auth-aside" aria-labelledby="auth-aside-heading">
      <div className="pp-auth-aside-copy">
        <h2 id="auth-aside-heading">Small steps.<br /><span>Clear progress.</span></h2>
        <ol className="pp-auth-steps">
          {steps.map(({ Icon, title, detail }) => <li key={title}>
            <span className="pp-auth-step-icon"><Icon size={17} aria-hidden="true" /></span>
            <div><strong>{title}</strong><p>{detail}</p></div>
          </li>)}
        </ol>
      </div>
      <svg className="pp-auth-path" viewBox="0 0 540 430" fill="none" aria-hidden="true">
        <path d="M116 432 299 249l63 63 181-181M167 451l134-134 62 62 180-180M66 451l232-267 63 64L554 48" />
        <circle cx="299" cy="249" r="5" /><circle cx="362" cy="312" r="5" />
        <path d="M498 131h45v45" />
      </svg>
    </aside>
  </Container>;
}
AuthLayout.propTypes = { title: PropTypes.string.isRequired, description: PropTypes.string.isRequired, children: PropTypes.node };
