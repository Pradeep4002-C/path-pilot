export const resumeTasks = new Set(["summary", "summary-refine", "experience", "project"]);

export function redactContact(text) {
  return text.replace(/https?:\/\/\S+|www\.\S+/giu, " ")
    .replace(/[\w.+%-]+@[\w.-]+\.[a-z]{2,}/giu, " ")
    .replace(/(?:\+?\d[\s().-]*){8,15}/gu, " ")
    .replace(/[\t ]{2,}/gu, " ").trim();
}

const tokenize = (text) => new Set(text.toLowerCase().match(/[\p{L}\p{N}+#]+/gu) || []);
const punctuation = /[.!?]$/u;
const segmenter = new Intl.Segmenter("en", { granularity: "sentence" });

export function selectResumeWording(text, modelSummary, task, role = "") {
  const lines = text.split(/\r?\n/u).flatMap((line) => [...segmenter.segment(line)].map(({ segment }) => segment))
    .map((line) => line.trim().replace(/^[-•]\s+/u, "")).filter(Boolean);
  const candidates = [...new Set(lines)];
  const model = tokenize(modelSummary);
  const target = tokenize(role);
  const ranked = candidates.map((line, index) => {
    const tokens = tokenize(line);
    const focus = [...tokens].filter((word) => word.length > 2).reduce((sum, word) =>
      sum + Number(model.has(word)) + 2 * Number(target.has(word)), 0);
    return { line, index, focus };
  }).sort((a, b) => b.focus - a.focus || a.index - b.index);
  // Keep all claims for refinements. Only the new-summary operation selects a subset.
  const selected = task === "summary" ? ranked.slice(0, 3).sort((a, b) => a.index - b.index).map(({ line }) => line) : candidates;
  const result = [];
  let length = 0;
  for (const sentence of selected) {
    if (length + sentence.length + 3 > 1800) break;
    const concise = sentence.replace(/\bin order to\b/giu, "to").replace(/\butilized\b/giu, "used");
    const normalized = concise.charAt(0).toLocaleUpperCase("en") + concise.slice(1);
    result.push(punctuation.test(normalized) ? normalized : normalized + ".");
    length += sentence.length + 3;
  }
  return result.join(task === "experience" || task === "project" ? "\n" : " ");
}
