import test from "node:test";
import assert from "node:assert/strict";
import { matchJob, resumeMatchText } from "../src/lib/jobMatching.js";
import { applicationDeadlines, calendarDay, daysUntil, goalReminders, practiceCoverage, resumeCompleteness } from "../src/lib/preparation.js";
import { emptyResume } from "../src/lib/resumeDraft.js";

test("keyword matching separates technical terms, recognizes phrases and counts each term once", () => {
  const resume = "JAVASCRIPT, C++, C sharp, Node JS and RESTful APIs. No experience described for other terms.";
  const result = matchJob(resume, "Java JavaScript JS C C++ C# Node.js NodeJS REST API Python");
  assert.deepEqual(result.matched, ["C++", "C#", "JavaScript", "Node.js", "REST APIs"]);
  assert.deepEqual(result.missing, ["C", "Java", "Python"]);
  assert.equal(result.coverage, 63);
  assert.deepEqual(matchJob("", ""), { matched: [], keywords: [], missing: [], required: [], optional: [], coverage: null });
  assert.deepEqual(matchJob("Expressive, Postgres", "Express.js PostgreSQL").matched, ["PostgreSQL"]);
  assert.equal(matchJob("Used Docker", "Collaborative and motivated", "Docker").coverage, 100);
  const draft = emptyResume();
  draft.personalInfo.email = "docker@example.invalid";
  draft.projects = [{ name: "API", description: "Python", technologies: "Docker" }];
  assert.equal(resumeMatchText(draft).includes("@"), false);
  assert.equal(matchJob(resumeMatchText(draft), "Docker Python").coverage, 100);
});

test("reminders use equal calendar days through DST and exclude closed records", () => {
  const goal = (text, day, status = "In Progress", priority = "Medium") => ({ text, targetDate: day, status, priority });
  const rows = [goal("late", "2026-10-31"), goal("today", "2026-11-01T00:00:00.000Z"),
    goal("soon", "2026-11-04"), goal("week", "2026-11-08"), goal("priority", "2026-11-13", "Not Started", "High"),
    goal("later", "2026-11-09"), goal("done", "2026-11-01", "Completed"), goal("archive", "2026-11-01", "Archived"),
    goal("invalid", "2026-11-31")];
  const today = "2026-11-01";
  assert.deepEqual(goalReminders(rows, today).map(({ text, days }) => [text, days]), [["late", -1], ["today", 0], ["soon", 3], ["week", 7], ["priority", 12]]);
  assert.equal(daysUntil("2026-02-30", today), null);
  assert.equal(calendarDay(new Date(2026, 10, 1, 23, 59)), today);
  const reopened = { ...rows[6], status: "In Progress" };
  assert.equal(goalReminders([reopened], today).length, 1);
  assert.deepEqual(goalReminders([], today), []);
});

test("readiness metrics count valid practiced IDs and keep optional resume sections optional", () => {
  assert.equal(resumeCompleteness(null), null);
  const data = emptyResume();
  data.personalInfo.name = "Learner";
  data.personalInfo.phone = "synthetic-phone";
  data.skills = ["React"];
  assert.deepEqual(resumeCompleteness(data).map(([, value]) => value), [true, true, true]);
  const catalog = [{ id: "one", category: "SQL" }, { id: "two", category: "SQL" }, { id: "three", category: "Web" }];
  assert.deepEqual(practiceCoverage(catalog, [{ questionId: "one", practiced: true }, { questionId: "two", revision: true }, { questionId: "foreign", practiced: true }]), [
    { category: "SQL", total: 2, practiced: 1 }, { category: "Web", total: 1, practiced: 0 },
  ]);
  assert.deepEqual(applicationDeadlines([], "2026-11-01"), []);
  const rows = [{ _id: "1", stage: "Saved", deadline: "2026-11-03" }, { _id: "2", stage: "Interview", deadline: "2026-11-01", nextEventOn: "2026-11-04" },
    { _id: "3", stage: "Withdrawn", nextEventOn: "2026-11-01" }];
  assert.deepEqual(applicationDeadlines(rows, "2026-11-01").map(({ id, days }) => [id, days]), [["1", 2], ["2", 3]]);
});


test("keyword evaluation separates explicit negation, aliases and related skills", () => {
  const examples = [
    ["Shipped React and JavaScript features.", "React and JS", ["JavaScript", "React"]],
    ["Developed RESTful web services.", "Experience building backend APIs.", []],
    ["Built with JavaScript.", "Java", []],
    ["Used C++ and C sharp.", "C, C++, and C#", ["C++", "C#"]],
    ["No experience with Docker or Kubernetes, but used Git.", "Docker, Kubernetes, Git", ["Git"]],
    ["I have not used React. Built with Node.js.", "React and Node.js", ["Node.js"]],
    ["Interested in Design Thinking.", "Python and AWS", []],
    ["PostgreSQL experience", "MySQL required.", []],
    ["MongoDB: no experience. Wrote SQL queries.", "MongoDB and SQL", ["SQL"]],
    ["No experience with React. Later used React for a project.", "React", ["React"]],
  ];
  for (const [resume, job, expected] of examples) {
    assert.deepEqual(matchJob(resume, job).matched, expected, resume + " | " + job);
  }
});
