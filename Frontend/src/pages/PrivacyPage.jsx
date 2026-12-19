import { ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { Page, PageHeading, Panel } from "../workspace/WorkspaceUi.jsx";
import { supportEmail } from "../public-site/EligibilityControls.jsx";

export default function PrivacyPage() {
  return <Page className="pp-policy-page">
    <PageHeading className="pp-feature-heading pp-tone-teal" icon={ShieldCheck} title="Privacy notice" label="PathPilot · Policy version December 19, 2026">
      How we handle your information and how you can ask for help.
    </PageHeading>
    <div className="pp-stack">
      <Panel title="Who we are" className="pp-work-copy">
        <p>PathPilot is a personal, non-commercial academic career-preparation demonstration operated by Pradeep Chavan. It is intended for school students, college students, graduates and job seekers.</p>
        <p>For privacy, guardian permission and account requests, contact <a href={"mailto:" + supportEmail}>{supportEmail}</a>. The <Link to="/terms">Terms of Use</Link> explain account eligibility and acceptable conduct.</p>
      </Panel>
      <Panel title="A note for younger learners" className="pp-work-copy">
        <p>You can read career and interview information and explore fictional goals and resume examples without giving us your name, age, school or email. If you are under 18, ask a parent or guardian before creating an account.</p>
        <p>Private student accounts for eligible 13–17-year-olds require a verified guardian invitation and will only be opened when the relevant safeguards and provider arrangements are ready. Under-13 account registration is unavailable at this stage. Public learning resources remain available. Younger students must keep their home address, school details, phone numbers, passwords and private photos out of practice text or shared content.</p>
      </Panel>
      <Panel title="Information and its purpose" className="pp-work-copy">
        <ul>
          <li><strong>Public visitors.</strong> Hosting providers may process basic network, device and security information to deliver resources and protect the service. Public pages do not ask for an account or personal profile. Theme choices are stored locally in your browser.</li>
          <li><strong>Accounts.</strong> We use a name or private display name, email, password hash, age group, policy acceptance and account dates to authenticate and manage access. We do not require a date of birth. A browser session cookie and a server-side session record keep eligible accounts signed in. Session records expire after seven days and logout revokes the current session.</li>
          <li><strong>Guardian consent.</strong> When youth enrollment is available, the operator verifies the guardian’s authority, identity and adult eligibility through an appropriate method before issuing an invitation. The account system stores an email digest, limited verification method and private case reference, approval, expiry and withdrawal timestamps, policy version and an invitation hash. We do not need children to upload government identity documents. Any necessary external evidence is handled privately by the operator.</li>
          <li><strong>Preparation workspace.</strong> Goals, application records, interview practice and other saved workspace data are stored in MongoDB Atlas. Readiness metrics use the preparation records you enter. Avoid unnecessary contact, school or sensitive details.</li>
          <li><strong>Resume tools.</strong> Resume Studio drafts and styling can be saved in your own browser, and you can export them through the print dialog. The job matcher works in the browser. The deterministic Writing Assistant sends your selected text to PathPilot’s server for rules-based editing. If AI suggestions are enabled for an eligible adult account, PathPilot sends statements extracted from the selected excerpt to GroqCloud only when you choose to share them for that request. Keep names, contact details, private links and confidential information out of the excerpt. PathPilot keeps short-lived account and request timestamps to enforce usage limits. You can choose rules-based editing without sending content to Groq. Review every suggestion before using it.</li>
          <li><strong>Avatar images.</strong> Eligible adults may upload optional profile images when uploads are enabled. Cloudinary stores and delivers the image using a URL that someone with the link can access. Replacing an image changes the current reference. Old images can remain until an authorized operator deletes them. Teen accounts use a private default avatar.</li>
          <li><strong>Community and calls.</strong> When enabled for eligible adults, discussions, comments, likes and bookmarks use the community database. Other participants can see displayed names and avatars. Socket.IO exchanges room IDs, messages, device state and connection information. WebRTC can connect cameras, microphones and peer media directly, using Google’s STUN servers for connectivity. PathPilot does not provide call recording or a media archive. Other participants may have recording tools.</li>
        </ul>
      </Panel>
      <Panel title="Hosting and security" className="pp-work-copy">
        <p>PathPilot uses Vercel for its frontend, Render for the server and signaling, MongoDB Atlas for account records and Cloudinary for optional images. Google STUN may receive network connection information when calls are used. Providers may process information in other locations. Their security logs and copies have separate retention settings.</p>
        <p>Passwords are hashed, hosted account connections use HTTPS, private API requests require a valid account session and server-side eligibility, and private API responses are not publicly cached. PathPilot does not use targeted advertising or behavioral profiling of children. Browser drafts may remain on your device after logout.</p>
        <ul>
          <li><a href="https://vercel.com/legal/privacy-notice">Vercel Privacy Notice</a></li>
          <li><a href="https://render.com/privacy">Render Privacy Policy</a></li>
          <li><a href="https://www.mongodb.com/legal/privacy/privacy-policy">MongoDB Privacy Policy</a></li>
          <li><a href="https://cloudinary.com/privacy">Cloudinary Privacy Policy</a></li>
          <li><a href="https://policies.google.com/privacy">Google Privacy Policy</a></li>
          <li><a href="https://console.groq.com/docs/your-data">GroqCloud data handling</a></li>
        </ul>
      </Panel>
      <section id="requests">
        <Panel title="Manage or delete your information" className="pp-work-copy">
          <p>Contact <a href={"mailto:" + supportEmail + "?subject=PathPilot%20privacy%20request"}>{supportEmail}</a> to request access, correction, deletion, a copy of your information, account closure, or withdrawal of guardian permission. Please describe the request and identify your account. Do not email passwords, invitation codes or unnecessary identity documents.</p>
          <p>The operator will verify your relationship to the account using an appropriate secure method before making changes. The operator aims to acknowledge requests within seven calendar days and resolve ordinary verified requests within thirty days, subject to applicable legal deadlines and necessary retention. If more time is needed, the operator will communicate the reason.</p>
          <p>PathPilot does not currently provide self-service account deletion or a complete data-export feature. The operator will review relevant account and session records, saved goals, applications, interview data, resume records, discussion references and profile images, including older replacements. Provider caches, backups and legally required security records may remain under their applicable rules. To remove a browser-local resume draft, clear the appropriate website storage on each device. Export a PDF first if you wish to keep a copy.</p>
        </Panel>
      </section>
      <Panel title="Retention and youth safeguards" className="pp-work-copy">
        <p>Account and preparation records can remain while an account is in use or until eligible data is removed through a verified request. Inactive accounts and superseded avatar images require an operator-managed review. Automatic inactivity or photo deletion is not currently implemented. Consent invitations expire after 72 hours, and guardian approvals are subject to withdrawal, policy review and renewal at least annually.</p>
        <p>Youth enrollment is restricted to the approved private preparation features. Community discussion, bookmarks of member discussions, profile photo uploads and video calls are unavailable to youth accounts. A parent or guardian can contact the operator to withdraw permission, and a student becoming an adult can request a verified transition and review the current policy.</p>
        <p>For safety or privacy concerns, use the <Link to="/terms#reporting">reporting procedure</Link>. We will revise this notice when enabled features, policies or data handling change.</p>
      </Panel>
    </div>
  </Page>;
}
