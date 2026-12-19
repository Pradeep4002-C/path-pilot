import { ScrollText } from "lucide-react";
import { Link } from "react-router-dom";
import { Page, PageHeading, Panel } from "../workspace/WorkspaceUi.jsx";
import { supportEmail } from "../public-site/EligibilityControls.jsx";

export default function TermsPage() {
  return <Page className="pp-policy-page">
    <PageHeading className="pp-feature-heading pp-tone-teal" icon={ScrollText} title="Terms of use" label="PathPilot · Policy version December 19, 2026">
      Conditions for using the career-preparation resources and private workspace.
    </PageHeading>
    <div className="pp-stack">
      <Panel title="Access and eligibility" className="pp-work-copy">
        <p>PathPilot is operated by Pradeep Chavan as a personal, non-commercial academic demonstration. Public learning resources are intended for all ages and can be browsed without an account.</p>
        <p>To self-register for the adult workspace, you must accurately confirm that you are at least 18 years old and accept the current terms and privacy notice. An eligible teen aged 13–17 may have a limited private account only through verified parent or lawful guardian permission when that enrollment process is enabled. Under-13 registration is unavailable at this stage. Eligibility for a feature is checked on the server.</p>
        <p>Community, member discussion bookmarks, image uploads and video calls are restricted to eligible adult accounts when those features are enabled. When enabled, hosted AI is available to eligible adults who explicitly choose to share each resume excerpt. AI availability depends on usage limits and provider status. Rules-based editing remains available. If you need assistance confirming or changing eligibility, contact support with a parent or guardian where applicable.</p>
      </Panel>
      <Panel title="Use PathPilot responsibly" className="pp-work-copy">
        <ul>
          <li>Provide appropriately shared and accurate account details. Keep your password and any private guardian invitation confidential.</li>
          <li>Respect other people. Harassment, impersonation, threats, exploitation, illegal content, spam and sharing another person’s private information without permission are prohibited.</li>
          <li>Only share call room IDs with intended participants. Respect camera and microphone choices. Do not record or distribute another person’s media or messages without appropriate permission.</li>
          <li>Use only content you have the right to share. Review resume wording, matching results, example opportunities and readiness metrics before relying on them. Illustrative opportunities are not live vacancies.</li>
        </ul>
      </Panel>
      <section id="reporting">
        <Panel title="Report abuse or request help" className="pp-work-copy">
          <p>If you experience unwanted contact, harassment, inappropriate material, a privacy concern or an unsafe call, leave the interaction and contact <a href={"mailto:" + supportEmail + "?subject=PathPilot%20abuse%20report"}>{supportEmail}</a>. Provide a brief description and, when available, a discussion or room reference and approximate time. Do not include intimate material, extra personal information or account credentials.</p>
          <p>The operator may restrict access or hide reported discussions while reviewing a report. Urgent safety concerns should be raised with an appropriate trusted person or local authority. A student or guardian may also use the <Link to="/privacy#requests">privacy and account request process</Link> to withdraw permission, request deletion or ask for assistance.</p>
        </Panel>
      </section>
      <Panel title="Service availability and changes" className="pp-work-copy">
        <p>PathPilot offers preparation tools and examples. It does not guarantee hiring, admission or placement outcomes. Free hosting may have cold starts, usage limits or service interruptions, and peer calls may fail depending on network conditions.</p>
        <p>Read the <Link to="/privacy">Privacy Notice</Link> for information about data handling, account deletion and provider services. The operator may update these terms when capabilities or requirements change. Account access may require reviewing the new version.</p>
      </Panel>
    </div>
  </Page>;
}
