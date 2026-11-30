import { test } from "node:test";
import assert from "node:assert/strict";
import { emptyResume, readResumeDraft, safeProjectLink, summaryStarter, summaryTemplates, writeResumeDraft } from "../src/lib/resumeDraft.js";
import { formatTargetDate, goalCounts, isNewGoalCompletion, progressPercent } from "../src/lib/goalMetrics.js";
import { avatarInitials, avatarPhoto } from "../src/lib/avatar.js";
import { matchJob } from "../src/lib/jobMatching.js";

test("resume drafts restore only for their owning account", () => {
  const data = emptyResume();
  data.personalInfo.name = "Synthetic Applicant";
  data.skills = ["SQL"];
  const values = new Map([["resumeData", JSON.stringify(data)]]);
  const storage = { getItem: (key) => values.get(key), setItem: (key, value) => values.set(key, value) };
  assert.equal(readResumeDraft(storage, "first"), null);
  writeResumeDraft(storage, "first", { data, font: "Georgia", theme: "classic", template: "modern" });
  assert.deepEqual(readResumeDraft(storage, "first"), { data, font: "Georgia", theme: "classic", template: "modern" });
  assert.equal(readResumeDraft(storage, "second"), null);
  assert.throws(() => writeResumeDraft(storage, null, { data }));
});

test("summary templates use only supplied facts and resume links accept HTTP(S)", () => {
  const data = emptyResume();
  data.experience = [{ title: "Research intern", duration: "3 months" }];
  assert.deepEqual(summaryTemplates(data), ["Experience: Research intern."]);
  assert.deepEqual(summaryTemplates(emptyResume()), []);
  assert.equal(safeProjectLink("example.invalid"), "");
  assert.equal(safeProjectLink("https://example.invalid/project"), "https://example.invalid/project");
});

test("goal calculations handle zero targets, archived records and calendar dates", () => {
  assert.equal(progressPercent({ current: 0, target: 0 }), 0);
  assert.equal(progressPercent({ current: 2, target: 1 }), 100);
  assert.deepEqual(goalCounts([{ status: "Archived", completed: true }]), { activeGoals: 0, totalGoals: 0, completedGoals: 0, completionRate: 0 });
  assert.deepEqual(goalCounts([{ status: "In Progress" }, { status: "Completed", completed: true }, { status: "Archived", completed: true }]),
    { activeGoals: 1, totalGoals: 2, completedGoals: 1, completionRate: 50 });
  assert.equal(formatTargetDate("2026-12-01T00:00:00.000Z", "en-US"), "12/1/2026");
});

test("goal celebration requires a persisted transition to full completion", () => {
  const active = { _id: "goal-1", status: "In Progress", progress: { current: 1, target: 4 } };
  const completed = { ...active, status: "Completed", completed: true, completedAt: "2026-11-27T00:00:00.000Z",
    progress: { current: 4, target: 4 } };
  assert.equal(isNewGoalCompletion(active, completed), true);
  assert.equal(isNewGoalCompletion(active, false), false);
  assert.equal(isNewGoalCompletion(undefined, completed), false);
  assert.equal(isNewGoalCompletion(completed, completed), false);
  assert.equal(isNewGoalCompletion({ ...completed, status: "Archived" }, completed), false);
  assert.equal(isNewGoalCompletion(active, { ...completed, _id: "different-goal" }), false);
  assert.equal(isNewGoalCompletion(active, { ...completed, progress: active.progress }), false);
  assert.equal(isNewGoalCompletion(active, { ...completed, completedAt: null }), false);
  assert.equal(isNewGoalCompletion(active, { ...completed, status: "Archived" }), false);
});

test("summary starter retains full passages and qualifications within the input limit", () => {
  const data = emptyResume();
  data.experience = [{ title: "Intern", description: "Used React. Built a prototype. Wrote tests. Did not deploy it." }];
  data.projects = [{ description: "Built a catalog in SQLite. It was a class project." }, { description: "Documented " + "x".repeat(1800) }];
  data.skills = ["React"];
  assert.equal(summaryStarter(data), "Used React. Built a prototype. Wrote tests. Did not deploy it.\n\nBuilt a catalog in SQLite. It was a class project.\n\nSkills: React.");
});
test("avatars use grapheme initials and only trusted image delivery URLs", () => {
  assert.equal(avatarInitials("  Élodie  Silva "), "ÉS");
  assert.equal(avatarInitials("李"), "李");
  assert.equal(avatarInitials("👩🏽‍💻 Nïa"), "N");
  assert.equal(avatarInitials("—"), "?");
  assert.equal(avatarPhoto("https://attacker.invalid/c/image/upload/avatar.png"), "");
  assert.equal(avatarPhoto("https://person:pass@res.cloudinary.com/c/image/upload/avatar.png"), "");
  assert.equal(avatarPhoto("https://res.cloudinary.com/c/image/upload/v1/avatar.png"), "https://res.cloudinary.com/c/image/upload/v1/avatar.png");
});

test("matching separates preferred criteria, negation and explicit qualifications", () => {
  const result = matchJob(
    "I haven't used Docker. Four years of professional TypeScript experience. Studying for AWS Certified Solutions Architect.",
    "TypeScript: 3+ years of professional experience. Docker required. AWS Certified Solutions Architect certification required. React preferred."
  );
  assert.deepEqual(result.matched, ["TypeScript"]);
  assert.deepEqual(result.missing, ["Docker", "AWS Certified Solutions Architect"]);
  assert.deepEqual(result.optional.map(({ label, supported }) => [label, supported]), [["React", false]]);
  assert.equal(result.coverage, 33);
  assert.deepEqual(matchJob("Wrote TypeScript. JavaScript project.", "Java required.").matched, []);
  assert.deepEqual(matchJob("B.Sc. in Physics.", "Bachelor's degree required.").matched, ["Bachelor’s degree"]);
  assert.deepEqual(matchJob("Pursuing a bachelor's degree.", "Bachelor's degree required.").matched, []);
  assert.deepEqual(matchJob("Earned AWS Certified Solutions Architect (expired).",
    "AWS Certified Solutions Architect certification required.").matched, []);
});
