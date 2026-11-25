import Resume from "../models/resume.model.js";
import { summarizeText } from "../utils/aiSummarizer.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";

export const summarizeResume = asyncHandler(async (req, res) => {
  const { text } = req.body ?? {};
  if (typeof text !== "string" || !text.trim() || text.length > 12000) {
    throw new ApiError(400, "Enter resume text up to 12,000 characters");
  }
  if (!process.env.HF_API_TOKEN) throw new ApiError(503, "Resume summarization is unavailable");
  try {
    res.json({ summary: await summarizeText(text.trim()) });
  } catch {
    throw new ApiError(502, "The summary service did not respond successfully");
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
