export const templateStyles = [
  ["professional", "Professional", "Classic single column"],
  ["modern", "Modern", "Two columns on wide screens and in print"],
  ["creative", "Creative", "Asymmetric header and section accents"],
  ["executive", "Executive", "Larger headings and generous spacing"],
  ["entry-level", "Entry level", "Compact spacing for shorter documents"],
];

export const resumeColors = [
  ["modern", "Modern Blue", "#1e40af"], ["classic", "Classic Gray", "#374151"], ["creative", "Creative Purple", "#7e22ce"],
  ["corporate", "Corporate Green", "#047857"], ["minimal", "Minimal Black", "#0f172a"],
];
export const resumeFonts = ["Arial", "Georgia", "Times New Roman", "Courier New", "Verdana"];

export const emptyResume = () => ({
  personalInfo: { name: "", email: "", phone: "", location: "", linkedin: "", portfolio: "" },
  summary: "", experience: [], education: [], skills: [], projects: [],
});

const draftKey = (userId) => `pathpilot:resume:v1:${userId}`;
const text = (value) => typeof value === "string" ? value : "";
const pick = (source, keys) => Object.fromEntries(keys.map((key) => [key, text(source?.[key])]));
const entries = (value, keys) => Array.isArray(value) ? value.map((entry) => pick(entry, keys)) : [];

export function readResumeDraft(storage, userId) {
  if (!userId) return null;
  const saved = JSON.parse(storage.getItem(draftKey(userId)) ?? "null");
  if (!saved?.data || saved.owner !== userId) return null;
  const { data } = saved;
  return {
    data: {
      personalInfo: pick(data.personalInfo, Object.keys(emptyResume().personalInfo)),
      summary: text(data.summary),
      experience: entries(data.experience, ["title", "company", "duration", "description"]),
      education: entries(data.education, ["degree", "institution", "year", "gpa"]),
      projects: entries(data.projects, ["name", "description", "technologies", "link"]),
      skills: Array.isArray(data.skills) ? data.skills.filter((skill) => typeof skill === "string") : [],
    },
    font: text(saved.font),
    theme: text(saved.theme),
    template: text(saved.template),
  };
}

export function writeResumeDraft(storage, userId, draft) {
  if (!userId) throw new Error("An account is required");
  storage.setItem(draftKey(userId), JSON.stringify({ ...draft, owner: userId }));
}

export function safeProjectLink(value) {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

export function summaryTemplates(data) {
  const skills = data.skills.map((skill) => skill.trim()).filter(Boolean).slice(0, 5);
  const titles = data.experience.map(({ title }) => title.trim()).filter(Boolean);
  const degrees = data.education.map(({ degree }) => degree.trim()).filter(Boolean);
  return [
    skills.length ? `Skills: ${skills.join(", ")}.` : "",
    titles.length ? `Experience: ${titles.join(", ")}.` : "",
    degrees.length ? `Education: ${degrees.join(", ")}.` : "",
  ].filter(Boolean);
}

export function summaryStarter(data) {
  const sources = [...data.experience, ...data.projects].map(({ description }) => description);
  const selected = [];
  for (const source of [...sources, ...summaryTemplates(data)]) {
    const text = source?.trim().replace(/\r?\n(?:[\t ]*\r?\n)+/gu, "\n");
    if (!text || !/[\p{L}\p{N}]/u.test(text) || [...selected, text].join("\n\n").length > 1800) continue;
    selected.push(text);
    if (selected.length === 3) break;
  }
  return selected.join("\n\n");
}
