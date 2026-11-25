export function progressPercent(progress) {
  if (!Number.isFinite(progress?.current) || !Number.isFinite(progress.target) || progress.target <= 0) return 0;
  return Math.max(0, Math.min(100, (progress.current / progress.target) * 100));
}

export function goalCounts(goals) {
  const active = goals.filter((goal) => goal.status !== "Archived");
  const completedGoals = active.filter((goal) => goal.completed && goal.status === "Completed").length;
  return {
    totalGoals: active.length,
    completedGoals,
    completionRate: active.length ? (completedGoals / active.length) * 100 : 0,
  };
}

export function formatTargetDate(value, locales) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString(locales, { timeZone: "UTC" });
}
