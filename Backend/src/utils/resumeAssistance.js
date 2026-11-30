export const resumeTasks = new Set(["summary", "summary-refine", "experience", "project"]);

const tokenize = (text) => new Set(text.toLowerCase().match(/[\p{L}\p{N}+#]+/gu) || []);
const punctuation = /[.!?]$/u;
const segmenter = new Intl.Segmenter("en", { granularity: "sentence" });

export function resumeFacts(text) {
  const lines = text.split(/\r?\n/u).flatMap((line) => [...segmenter.segment(line)].map(({ segment }) => segment))
    .map((line) => line.trim().replace(/^[-•]\s+/u, "")).filter((line) => /[\p{L}\p{N}]/u.test(line));
  return [...new Set(lines.filter((line) => !/^\[redacted\][.!?]?$/u.test(line)))];
}

export function selectResumeWording(text, task, role = "") {
  let selected;
  if (task === "summary") {
    const target = tokenize(role);
    // Ranking whole passages keeps limitations attached to the work they describe.
    selected = text.split(/\r?\n(?:[\t ]*\r?\n)+/u).map((paragraph, index) => {
      const facts = resumeFacts(paragraph);
      const focus = [...tokenize(paragraph)].filter((word) => word.length > 2).reduce((sum, word) =>
        sum + Number(target.has(word)), 0);
      return { facts, index, focus };
    }).filter(({ facts }) => facts.length).sort((a, b) => b.focus - a.focus || a.index - b.index).slice(0, 3)
      .sort((a, b) => a.index - b.index).flatMap(({ facts }) => facts);
  } else selected = resumeFacts(text);
  return selected.map((sentence) => {
    const concise = sentence.replace(/\bin order to\b/giu, "to").replace(/\butilized\b/giu, "used")
      .replace(/\bwith the use of\b/giu, "using").replace(/\bhelped to\b/giu, "helped");
    const preserveInitial = /^(?:[a-z]+[A-Z]|npm\b|pnpm\b|npx\b|pip\b|curl\b)/u.test(concise);
    const normalized = preserveInitial ? concise : concise.charAt(0).toLocaleUpperCase("en") + concise.slice(1);
    return punctuation.test(normalized) ? normalized : normalized + ".";
  }).join(task === "experience" || task === "project" ? "\n" : " ");
}

const wordingEdits = [
  ["utilized", "used"], ["utilizes", "uses"], ["in order to", "to"],
  ["with the use of", "using"], ["by means of", "using"], ["as a means of", "to"],
  ["made use of", "used"], ["carried out", "performed"],
  ["helped to", "helped"], ["helped with the setup of", "helped set up"],
  ["did not", "didn't"], ["does not", "doesn't"], ["was not", "wasn't"],
  ["made a prototype", "built a prototype"], ["worked with", "collaborated with"],
  ["worked together with", "collaborated with"],
  ["wrote down", "recorded"], ["the process of setting up", "setting up"],
  ["for the purpose of", "to"], ["assisted with", "helped with"],
];

export const allowedWording = wordingEdits.map(([from, to]) => `"${from}" → "${to}"`).join(", ");

function canonicalWording(text) {
  let normalized = text.trim().replace(/[’]/gu, "'").replace(/\s+/gu, " ")
    .replace(/(?<![.!?])\.$/u, "").replace(/^[Ii] /u, "");
  normalized = normalized.charAt(0).toLocaleLowerCase("en") + normalized.slice(1);
  for (const [from, to] of wordingEdits) normalized = normalized.replace(new RegExp(`\\b${from}\\b`, "gu"), to);
  return normalized;
}

export function groundResumeSuggestion(facts, suggestions, task) {
  const count = facts.length;
  if (!Array.isArray(suggestions) || suggestions.length !== count) return "";
  const used = new Set();
  const selected = [];
  for (const { source, text } of suggestions.filter((entry) => entry && typeof entry === "object")) {
    if (!Number.isInteger(source) || !facts[source] || used.has(source) || typeof text !== "string" ||
        !text.trim() || text.length > facts[source].length + 60 || /[\r\n]/u.test(text) ||
        (/^[Ii] /u.test(text) && !/^[Ii] /u.test(facts[source])) ||
        canonicalWording(text) !== canonicalWording(facts[source])) return "";
    used.add(source);
    selected.push({ source, text: text.trim() });
  }
  if (selected.length !== count) return "";
  selected.sort((a, b) => a.source - b.source);
  return selected.map(({ text }) => text).join(task === "experience" || task === "project" ? "\n" : " ");
}
