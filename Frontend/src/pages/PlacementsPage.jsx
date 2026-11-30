import { useState } from "react";
import { ArrowRight, Briefcase, CalendarDays, MapPin } from "lucide-react";
import { ButtonLink, Feedback } from "../public-site/Primitives.jsx";
import { Badge, Page, PageHeading, Panel } from "../workspace/WorkspaceUi.jsx";
import { useAuthStore } from "../store/useAuthStore.js";

const companies = [
  { name: "Google", location: "Multiple locations", deadline: "No fixed date in this example", roles: [
    ["Software Engineer", "Design, build, and maintain software systems."],
    ["Product Manager", "Define product priorities and work with engineering and design."],
    ["UX Designer", "Research user needs and prototype product experiences."],
  ] },
  { name: "Microsoft", location: "Remote and on-site", deadline: "June 15, 2025", roles: [
    ["Cloud Developer", "Build services and deployment workflows for cloud environments."],
    ["Data Scientist", "Use statistics and models to interpret data and answer product questions."],
    ["Technical Program Manager", "Coordinate technical work across teams and track delivery risks."],
  ] },
  { name: "Amazon", location: "Bangalore, India", deadline: "May 30, 2025", roles: [
    ["SDE Intern", "Contribute to an engineering project and learn team development practices."],
    ["Business Analyst", "Analyze business data and present findings to guide decisions."],
    ["Operations Manager", "Coordinate daily operations and improve delivery processes."],
  ] },
];

export default function PlacementsPage() {
  const signedIn = useAuthStore((state) => Boolean(state.authUser?._id));
  const [index, setIndex] = useState(0);
  const company = companies[index];
  return <Page className="pp-placement-page">
    <PageHeading className="pp-feature-heading pp-tone-amber" icon={Briefcase} label="Explore roles" title="Placement opportunities"
      actions={<>{signedIn && <ButtonLink to="/applications" variant="secondary">Application tracker</ButtonLink>}<ButtonLink to={signedIn ? "/goals" : "/signup"}>{signedIn ? "Plan your goals" : "Join PathPilot"} <ArrowRight size={17} aria-hidden="true" /></ButtonLink></>}>
      Explore example employers and compare the responsibilities of different roles.
    </PageHeading>
    <div className="pp-stack">
      <Feedback tone="notice">These are illustrative and historical examples. Live vacancies and applications are unavailable.</Feedback>
      <div className="pp-sample-layout">
        <Panel title="Sample employers" className="pp-placement-select"><div className="pp-sample-choices" role="group" aria-label="Select an example employer">
          {companies.map(({ name, roles }, choice) => <button key={name} type="button" aria-pressed={choice === index}
            aria-controls="employer-roles" onClick={() => setIndex(choice)}>{name}<span>{roles.length} roles</span></button>)}
        </div></Panel>
        <div id="employer-roles"><Panel title={company.name} className="pp-placement-detail" actions={<Badge tone="accent">Example employer</Badge>}>
          <div className="pp-stack">
            <p className="pp-row pp-muted"><MapPin size={17} aria-hidden="true" /> {company.location}</p>
            <p className="pp-row pp-muted"><CalendarDays size={17} aria-hidden="true" /> Example deadline · {company.deadline}</p>
            <ul className="pp-work-list">{company.roles.map(([role, description]) => <li key={role}>
              <div className="pp-row"><span className="pp-feature-icon"><Briefcase size={17} aria-hidden="true" /></span><h3><strong>{role}</strong></h3></div>
              <p className="pp-muted">{description}</p>
            </li>)}</ul>
          </div>
        </Panel></div>
      </div>
    </div>
  </Page>;
}
