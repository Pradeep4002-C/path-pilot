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
  "Project management": ["project management"], "Communication": ["communication"], "System design": ["system design"],
};
const lex = (text) => text.normalize("NFKC").toLowerCase().match(/[a-z0-9]+(?:\.[a-z0-9]+)*(?:\+\+|#)?/g) ?? [];
const patterns = Object.entries(terms).map(([label, aliases]) => [label, aliases.map(lex)]);

function recognized(text) {
  const tokens = lex(text);
  return patterns.filter(([label, aliases]) => aliases.some((phrase) =>
    tokens.some((_, start) => phrase.every((word, index) => tokens[start + index] === word) &&
      !(label === "C" && (tokens[start + 1] === "sharp" || (tokens[start + 1] === "plus" && tokens[start + 2] === "plus"))))))
    .map(([label]) => label);
}

export function resumeMatchText(data) {
  return [data.summary, ...data.skills, ...data.experience.flatMap(({ title, description }) => [title, description]),
    ...data.education.map(({ degree }) => degree), ...data.projects.flatMap(({ name, description, technologies }) => [name, description, technologies])]
    .join("\n");
}

export function matchJob(resume, job, title = "") {
  const keywords = recognized(`${title}\n${job}`);
  const resumeKeywords = new Set(recognized(resume));
  const matched = keywords.filter((word) => resumeKeywords.has(word));
  const missing = keywords.filter((word) => !resumeKeywords.has(word));
  return { keywords, matched, missing, coverage: keywords.length ? Math.round(matched.length / keywords.length * 100) : null };
}
