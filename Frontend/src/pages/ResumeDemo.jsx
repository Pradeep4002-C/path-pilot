import { ArrowRight, FileText, ListChecks, Printer } from "lucide-react";
import { ButtonLink } from "../public-site/Primitives.jsx";
import ProductIllustration from "../public-site/ProductIllustration.jsx";
import { Badge, Page, PageHeading, Panel } from "../workspace/WorkspaceUi.jsx";

const steps = [
  [ListChecks, "Add your experience", "Enter your own education, skills, projects, and experience."],
  [FileText, "Preview your document", "Choose a template and review your sections as you edit."],
  [Printer, "Print or save as PDF", "Use the browser’s print dialog to export the final document."],
];

export default function ResumeDemo() {
  return <Page className="pp-resume-demo">
    <PageHeading className="pp-feature-heading pp-tone-violet" icon={FileText} label="Product demo" title="Resume Studio demo" actions={<ButtonLink to="/resume">Open Resume Studio <ArrowRight size={17} aria-hidden="true" /></ButtonLink>}>
      See how Resume Studio organizes the information you provide into a printable document.
    </PageHeading>
    <div className="pp-sample-layout">
      <Panel title="Build your resume"><ul className="pp-work-list">
        {steps.map(([Icon, title, description]) => <li key={title} className="pp-demo-step">
          <span className="pp-feature-icon"><Icon size={18} aria-hidden="true" /></span><div><strong>{title}</strong><p className="pp-muted">{description}</p></div>
        </li>)}
      </ul></Panel>
      <Panel title="Sample document" className="pp-demo-document-panel" actions={<Badge tone="accent">Illustrative</Badge>}><ProductIllustration example="resume" /></Panel>
    </div>
  </Page>;
}
