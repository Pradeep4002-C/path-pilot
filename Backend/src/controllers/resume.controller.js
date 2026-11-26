import Resume from "../models/resume.model.js";
import { redactContact, resumeTasks, selectResumeWording } from "../utils/resumeAssistance.js";
import { summarizeText } from "../utils/aiSummarizer.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";

export const summarizeResume = asyncHandler(async (req, res) => {
  const { text, task, role } = req.body ?? {};
  if (typeof text !== "string" || !text.trim() || text.length > (task === undefined ? 12000 : 1800)) {
    throw new ApiError(400, task === undefined ? "Enter resume text up to 12,000 characters" : "Enter up to 1,800 characters of selected resume text");
  }
  if (task !== undefined && (!resumeTasks.has(task) || (role !== undefined && (typeof role !== "string" || role.length > 100)))) {
    throw new ApiError(400, "Choose a supported assistance action");
  }
  if (!process.env.HF_API_TOKEN) throw new ApiError(503, "Resume summarization is unavailable");
  const source = task === undefined ? text.trim() : redactContact(text);
  if (!source.trim()) throw new ApiError(400, "Add experience, skills, or project facts before requesting a suggestion");
  const controller = new AbortController();
  const cancel = () => { if (!res.writableEnded) controller.abort(); };
  res.once("close", cancel);
  try {
    const generated = await summarizeText(source, controller.signal);
    const summary = task === undefined ? generated : selectResumeWording(source, generated, task, role?.trim());
    if (!summary) throw new ApiError(422, "Add a shorter, complete sentence of resume facts to continue");
    res.json({ summary });
  } catch (error) {
    if (controller.signal.aborted) return;
    if (error instanceof ApiError) throw error;
    if (error?.name === "TimeoutError") throw new ApiError(504, "The summary service took too long to respond");
    throw new ApiError(502, "The summary service did not respond successfully");
  } finally {
    res.off("close", cancel);
  }
});

export const saveResume = asyncHandler(async (req, res) => {
  const { resumeText, summarizedText, font, theme, type } = req.body ?? {};
  if (typeof resumeText !== "string" || !resumeText.trim() || resumeText.length > 12000 ||
      [summarizedText, font, theme, type].some((value) => value !== undefined && (typeof value !== "string" || value.length > 12000))) {
    throw new ApiError(400, "Enter valid resume content");
  }
  await Resume.create({ userId: req.user._id, resumeText, summarizedText, font, theme, type });
  res.status(201).json({ message: "Resume saved successfully" });
});
