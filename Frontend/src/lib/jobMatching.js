const terms = {
  C: ["c"], "C++": ["c++", "cpp", "c plus plus"], "C#": ["c#", "c sharp"], Java: ["java"], JavaScript: ["javascript", "js", "ecmascript"],
  TypeScript: ["typescript", "ts"], React: ["react", "reactjs", "react.js"], "Node.js": ["node.js", "nodejs", "node js"],
  "Express.js": ["express.js", "expressjs", "express js", "express"], MongoDB: ["mongodb", "mongo"], "REST APIs": ["rest api", "rest apis", "restful api", "restful apis", "restful"],
  SQL: ["sql", "structured query language"], PostgreSQL: ["postgresql", "postgres"], MySQL: ["mysql"],
  Python: ["python"], Git: ["git"], Docker: ["docker"], AWS: ["aws", "amazon web services"], Azure: ["azure"],
  Kubernetes: ["kubernetes", "k8s"], HTML: ["html", "html5"], CSS: ["css", "css3"], "CI/CD": ["ci cd", "continuous integration", "continuous delivery"],
  GitHub: ["github"], Linux: ["linux"], Redis: ["redis"], GraphQL: ["graphql"], "Unit testing": ["unit testing", "unit tests"],
  "Data structures": ["data structures"], "Object-oriented programming": ["object oriented programming", "oop"], "Problem solving": ["problem solving"],
  "Technical writing": ["technical writing"], "Data analysis": ["data analysis"], "Machine learning": ["machine learning"],
  Svelte: ["svelte", "sveltekit"], Vue: ["vue", "vue.js", "vuejs"], Angular: ["angular"],
  "Bachelor’s degree": ["bachelor's degree", "bachelor degree", "bachelor of science", "bachelor of engineering"],
  "AWS Certified Solutions Architect": ["aws certified solutions architect", "aws solutions architect certification"],
  "Project management": ["project management"], "Communication": ["communication"], "System design": ["system design"],
};
const lex = (text) => text.normalize("NFKC").toLowerCase().match(/[a-z0-9]+(?:\.[a-z0-9]+)*(?:\+\+|#)?/g) ?? [];
const credentials = new Set(["AWS Certified Solutions Architect"]);
const education = new Set(["Bachelor’s degree"]);
const patterns = Object.entries(terms).map(([label, aliases]) => [label, aliases.map(lex)]);

const clauseBreak = /[;!?]+|\.(?=\s|$)|,\s*(?=(?:i\s+)?(?:built|used|developed|implemented|designed)\b)|[,\s]+\b(?:but|however|although|whereas)\b\s+/iu;
const bareNegation = /(?:^|\s)(?:no|without|zero|lack of)\s+(?:(?:prior|professional|practical|hands on|commercial|direct|previous)\s+)*(?:experience|exposure|familiarity|knowledge)\b/iu;
const negativeVerb = /\b(?:never|did not|do not|does not|have not|has not|had not|not yet)\s+(?:worked|work|used|use|built|build|learned|learn|studied|study|practiced|practice|earned|completed|held|hold)\b/iu;
const planned = /\b(?:interested in|plan to|planning to|want to|intend to|preparing for|studying for|working toward|pursuing|expected graduation|in progress)\b/iu;
const limited = /\b(?:tutorials?|class(?:room)?|coursework|academic|student project|personal project|hobby)\b/iu;
const professional = /\b(?:professional|commercial|industry|production|paid)\b/iu;
const earned = /\b(?:earned|obtained|achieved|hold|currently certified|certifications?\s*:)\b/iu;
const yearWords = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const normalized = (text) => text.normalize("NFKC").toLowerCase()
  .replace(/[’‘]/gu, "'").replace(/\b(?:did|does|do|have|has|had)n't\b/gu, (word) => word.slice(0, -3) + " not")
  .replace(/\bb\.?sc\.?\s+(?=in\b)/gu, "bachelor of science ")
  .replace(/\brestful http endpoints?\b/gu, "rest api");

function mentions(text) {
  const tokens = lex(text);
  const found = new Map();
  for (const [label, aliases] of patterns) {
    for (const phrase of aliases) {
      const start = tokens.findIndex((_, start) => {
        if (!phrase.every((word, index) => tokens[start + index] === word)) return false;
        return label !== "C" || (tokens[start + 1] !== "sharp" &&
          !(tokens[start + 1] === "plus" && tokens[start + 2] === "plus"));
      });
      if (start >= 0) {
        found.set(label, { before: tokens.slice(0, start).join(" "), after: tokens.slice(start + phrase.length).join(" ") });
        break;
      }
    }
  }
  if ([...found.keys()].some((label) => credentials.has(label))) found.delete("AWS");
  return found;
}

function years(text) {
  const match = text.match(/\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s*\+?\s*(?:years?|yrs?)\b/u);
  return match ? (/^\d/u.test(match[1]) ? Number(match[1]) : yearWords.indexOf(match[1])) : null;
}

function requirements(text) {
  const output = new Map();
  let optionalSection = false;
  for (const line of normalized(text).split(/\r?\n/u)) {
    const heading = line.match(/^\s*[-*•]?\s*(requirements?|minimum qualifications?|required(?: skills| qualifications)?|preferred(?: skills| qualifications)?|nice to have|bonus(?: skills)?)\s*:\s*/u);
    if (heading) optionalSection = /preferred|nice|bonus/u.test(heading[1]);
    for (const clause of (heading ? line.slice(heading[0].length) : line).split(clauseBreak)) {
      if (/\b(?:not required|not necessary|no\b.{0,72}\brequired)\b/u.test(clause)) continue;
      const chunks = clause.split(/,\s*(?=[^,]*(?:preferred|optional|nice to have|advantage|a plus)\b)/u);
      for (const chunk of chunks) {
        const optional = !/\b(?:required|must(?: have| know)?|minimum)\b/u.test(chunk) &&
          (optionalSection || /\b(?:preferred|optional|nice to have|a plus|bonus)\b/u.test(chunk));
        for (const [label] of mentions(chunk)) {
          const previous = output.get(label);
          if (previous && !previous.optional && optional) continue;
          const wasRequired = previous && !previous.optional && !optional;
          const minimum = education.has(label) || credentials.has(label) ? null : years(chunk);
          output.set(label, { label, optional,
            years: wasRequired ? Math.max(previous.years ?? 0, minimum ?? 0) || null : minimum,
            professional: !education.has(label) && !credentials.has(label) &&
              (professional.test(chunk) || Boolean(wasRequired && previous.professional)) });
        }
      }
    }
  }
  return [...output.values()];
}

function resumeEvidence(text) {
  const evidence = new Map();
  for (const line of normalized(text).split(/\r?\n/u)) {
    for (const clause of line.split(clauseBreak)) {
      const found = mentions(clause);
      for (const [label, { before, after }] of found) {
        if (bareNegation.test(before) || negativeVerb.test(before) || planned.test(clause) ||
            /^(?:no|zero) (?:experience|exposure|knowledge)\b/u.test(after)) continue;
        if (credentials.has(label) && (/\b(?:expired|lapsed|revoked|no longer)\b/u.test(clause) ||
            (!earned.test(clause) && !/\bcertifications?\s*:/u.test(clause)))) continue;
        const nearby = evidence.get(label) ?? [];
        nearby.push({
          years: found.size === 1 ? years(clause) : null,
          professional: professional.test(clause) && !limited.test(clause) && !bareNegation.test(after),
        });
        evidence.set(label, nearby);
      }
    }
  }
  return evidence;
}

export function resumeMatchText(data) {
  return [data.summary, ...data.skills, ...data.experience.flatMap(({ title, description }) => [title, description]),
    ...data.education.map(({ degree }) => degree), ...data.projects.flatMap(({ name, description, technologies }) => [name, description, technologies])]
    .join("\n");
}

export function matchJob(resume, job, title = "") {
  const evidence = resumeEvidence(resume);
  const explicit = requirements(job);
  const listed = new Set(explicit.map(({ label }) => label));
  const assessed = [...explicit, ...requirements(title).filter(({ label }) => !listed.has(label))]
    .map((item) => ({ ...item, supported: (evidence.get(item.label) ?? []).some((claim) =>
      (!item.professional || claim.professional) && (!item.years || claim.years >= item.years)) }));
  const required = assessed.filter(({ optional }) => !optional);
  const optional = assessed.filter((item) => item.optional);
  const keywords = required.map(({ label }) => label);
  const matched = required.filter(({ supported }) => supported).map(({ label }) => label);
  const missing = required.filter(({ supported }) => !supported).map(({ label }) => label);
  return { keywords, matched, missing, required, optional,
    coverage: keywords.length ? Math.round(matched.length / keywords.length * 100) : null };
}
