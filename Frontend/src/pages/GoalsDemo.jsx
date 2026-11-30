import { useState } from "react";
import { ArrowRight, Target } from "lucide-react";
import { ButtonLink } from "../public-site/Primitives.jsx";
import { Badge, Page, PageHeading, Panel, Progress } from "../workspace/WorkspaceUi.jsx";
import { useAuthStore } from "../store/useAuthStore.js";

const examples = {
  Career: [["Prepare for a senior developer interview", "August 2025", 2, 3], ["Learn React Native development", "June 2025", 2, 5]],
  Education: [["Prepare for an AWS certification", "May 2025", 3, 4]],
  Personal: [["Read twenty books", "December 2025", 6, 20], ["Run a half marathon", "October 2025", 3, 6]],
};

export default function GoalsDemo() {
  const [category, setCategory] = useState("Career");
  const signedIn = useAuthStore((state) => Boolean(state.authUser?._id));
  return <Page className="pp-goals-demo">
    <PageHeading className="pp-feature-heading pp-tone-teal" icon={Target} label="Interactive demo" title="Goal tracker demo"
      actions={<ButtonLink to={signedIn ? "/goals" : "/signup"}>{signedIn ? "Open my goals" : "Create an account"} <ArrowRight size={17} aria-hidden="true" /></ButtonLink>}>
      Explore how measurable goals look in PathPilot. Select a category and expand a sample goal to see its details.
    </PageHeading>
    <div className="pp-sample-layout">
      <Panel title="Goal categories"><div className="pp-sample-choices" role="group" aria-label="Sample goal categories">
        {Object.keys(examples).map((name) => <button type="button" key={name} aria-pressed={category === name} aria-controls="sample-goals"
          onClick={() => setCategory(name)}><span className="pp-row"><Target size={17} aria-hidden="true" />{name}</span>{examples[name].length}</button>)}
      </div></Panel>
      <div id="sample-goals"><Panel title={`${category} goals`} actions={<Badge>Sample data</Badge>}>
        <div className="pp-stack">{examples[category].map(([title, deadline, done, total]) =>
          <details key={title} className="pp-demo-disclosure"><summary>{title}</summary>
            <div className="pp-sample-milestones"><div className="pp-progress-meta"><span>{done} of {total} milestones</span><span>Example target · {deadline}</span></div>
            <Progress value={done / total * 100} label={`Sample progress for ${title}`} /></div>
          </details>)}</div>
      </Panel></div>
    </div>
  </Page>;
}
