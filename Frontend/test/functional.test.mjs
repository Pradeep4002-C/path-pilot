import { test } from "node:test";
import assert from "node:assert/strict";
import { emptyResume, readResumeDraft, safeProjectLink, summaryTemplates, writeResumeDraft } from "../src/lib/resumeDraft.js";
import { formatTargetDate, goalCounts, progressPercent } from "../src/lib/goalMetrics.js";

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
  assert.deepEqual(goalCounts([{ status: "Archived", completed: true }]), { totalGoals: 0, completedGoals: 0, completionRate: 0 });
  assert.equal(formatTargetDate("2026-12-01T00:00:00.000Z", "en-US"), "12/1/2026");
});
