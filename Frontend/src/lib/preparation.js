const dayMs = 86_400_000;

export const calendarDay = (date = new Date()) =>
  [String(date.getFullYear()).padStart(4, "0"), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");

export function daysUntil(value, today = calendarDay()) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}(?:T00:00:00\.000Z)?$/.test(value)) return null;
  const date = value.slice(0, 10);
  const parsed = new Date(date + "T00:00:00.000Z");
  if (Number.isNaN(+parsed) || parsed.toISOString().slice(0, 10) !== date) return null;
  const remaining = (+parsed - Date.parse(today + "T00:00:00.000Z")) / dayMs;
  return Number.isFinite(remaining) ? remaining : null;
}

export function deadlineLabel(days) {
  if (days < 0) return `${-days} day${days === -1 ? "" : "s"} overdue`;
  if (days === 0) return "Due today";
  return `Due in ${days} day${days === 1 ? "" : "s"}`;
}

export function goalReminders(goals, today) {
  return goals.filter((goal) => !goal.completed && (goal.status === "Not Started" || goal.status === "In Progress"))
    .map((goal) => ({ ...goal, days: daysUntil(goal.targetDate, today) }))
    .filter(({ days, priority }) => days !== null && (days <= 7 || (priority === "High" && days <= 14)))
    .sort((first, second) => first.days - second.days || Number(second.priority === "High") - Number(first.priority === "High"));
}

export function applicationDeadlines(items, today) {
  return items.flatMap((item) => {
    if (["Accepted", "Rejected", "Withdrawn"].includes(item.stage)) return [];
    const fields = item.stage === "Saved" ? [["deadline", "Application deadline"], ["nextEventOn", "Next interview or assessment"]]
      : [["nextEventOn", "Next interview or assessment"]];
    return fields.flatMap(([key, label]) => {
      const days = daysUntil(item[key], today);
      return days !== null && days <= 7 ? [{ id: item._id, item, days, label, date: item[key] }] : [];
    });
  }).sort((first, second) => first.days - second.days);
}

export function resumeCompleteness(data) {
  if (!data) return null;
  const { personalInfo, summary, skills, experience, education, projects } = data;
  return [
    ["Name", Boolean(personalInfo.name.trim())],
    ["Email or phone", Boolean(personalInfo.email.trim() || personalInfo.phone.trim())],
    ["At least one content section", Boolean(summary.trim() || skills.some((skill) => skill.trim()) ||
      [...experience, ...education, ...projects].some((entry) => Object.values(entry).some((value) => value.trim())))],
  ];
}

export function practiceCoverage(catalog, progress) {
  const studied = new Set(progress.filter(({ practiced }) => practiced).map(({ questionId }) => questionId));
  const groups = new Map();
  for (const { id, category } of catalog) {
    const entry = groups.get(category) || { category, total: 0, practiced: 0 };
    entry.total += 1;
    entry.practiced += Number(studied.has(id));
    groups.set(category, entry);
  }
  return [...groups.values()];
}
