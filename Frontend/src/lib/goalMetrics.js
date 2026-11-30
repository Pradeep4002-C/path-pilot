export function progressPercent(progress) {
  if (!Number.isFinite(progress?.current) || !Number.isFinite(progress.target) || progress.target <= 0) return 0;
  return Math.max(0, Math.min(100, (progress.current / progress.target) * 100));
}

export function isNewGoalCompletion(previous, saved) {
  return Boolean(previous && saved && previous._id === saved._id && !previous.completed && previous.status !== "Completed" &&
    saved.status === "Completed" && saved.completed === true && saved.completedAt &&
    saved.progress?.current === saved.progress?.target && progressPercent(saved.progress) === 100);
}

export function goalCounts(goals) {
  const tracked = goals.filter((goal) => goal.status !== "Archived");
  const completedGoals = tracked.filter((goal) => goal.completed && goal.status === "Completed").length;
  return {
    activeGoals: tracked.filter((goal) => goal.status === "Not Started" || goal.status === "In Progress").length,
    totalGoals: tracked.length,
    completedGoals,
    completionRate: tracked.length ? (completedGoals / tracked.length) * 100 : 0,
  };
}

export function formatTargetDate(value, locales) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString(locales, { timeZone: "UTC" });
}
