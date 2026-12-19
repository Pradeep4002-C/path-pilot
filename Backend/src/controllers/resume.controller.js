import Resume from "../models/resume.model.js";
import { groundResumeSuggestion, resumeFacts, resumeTasks, selectResumeWording } from "../utils/resumeAssistance.js";
import { GroqResponseError, rewriteWithGroq } from "../utils/groqResume.js";
import { canUseGroq, createHostedBudget, groqConfigured, hostedInputLimit, productionWritingLimits, unsuitableHostedExcerpt } from "../utils/groqAccess.js";
import { reserveWritingAttempt } from "../lib/writingQuota.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";

const localHostedBudget = createHostedBudget();
const productionHostedBudget = createHostedBudget();

export const assistantOptions = (req, res) => res.json(canUseGroq(req)
  ? { provider: "hosted", maxInput: hostedInputLimit }
  : { provider: "local", tasks: [] });

export const summarizeResume = asyncHandler(async (req, res) => {
  const { text, task = "summary", role, provider = "local", consent, adultConfirmed } = req.body ?? {};
  if (!resumeTasks.has(task) || (role !== undefined && (typeof role !== "string" || role.length > 100)) ||
      !["local", "hosted"].includes(provider)) {
    throw new ApiError(400, "Choose a supported assistance action");
  }
  const hosted = provider === "hosted";
  const maxInput = hosted ? hostedInputLimit : 12000;
  if (typeof text !== "string" || !text.trim() || text.length > maxInput) {
    throw new ApiError(400, `Enter up to ${maxInput.toLocaleString("en-US")} characters of selected resume text`);
  }
  if (!hosted) {
    const summary = selectResumeWording(text.trim(), task, role);
    if (!summary) throw new ApiError(422, "Add a sentence with a specific resume fact");
    return res.json({ summary });
  }
  if (!groqConfigured()) throw new ApiError(503, "AI suggestions are unavailable. Use local wording.");
  if (!canUseGroq(req)) throw new ApiError(403, "AI suggestions are unavailable for this account. You can use local wording.");
  if (adultConfirmed !== true) throw new ApiError(403, "Confirm your adult eligibility before requesting AI wording.");
  if (consent !== true) throw new ApiError(400, "Confirm external processing of this excerpt before requesting AI wording.");
  if (role !== undefined) throw new ApiError(400, "Send selected resume text only.");
  if (unsuitableHostedExcerpt(text)) {
    throw new ApiError(422, "Remove contact details, confidential content and instructions, or use local wording.");
  }
  const facts = resumeFacts(text);
  if (!facts.length || facts.length > 16) throw new ApiError(422, "Select between one and sixteen short resume statements.");
  const account = String(req.user._id);
  const hostedBudget = process.env.NODE_ENV === "production" ? productionHostedBudget : localHostedBudget;
  const delay = hostedBudget.begin(account);
  if (delay) {
    res.set("Retry-After", String(delay));
    throw new ApiError(429, "AI requests are temporarily limited. Try again later or use local wording.");
  }
  const controller = new AbortController();
  const cancel = () => { if (!res.writableEnded) controller.abort(); };
  res.once("close", cancel);
  try {
    if (process.env.NODE_ENV === "production") {
      const limits = productionWritingLimits();
      const reserved = limits && await reserveWritingAttempt(account, limits).catch(() => null);
      if (reserved === null) throw new ApiError(503, "AI availability could not be checked. Use local wording or try again later.");
      if (!reserved) {
        res.set("Retry-After", "60");
        throw new ApiError(429, "The AI request limit has been reached. You can still use local wording.");
      }
    }
    if (controller.signal.aborted) return;
    const suggestions = await rewriteWithGroq(facts, task, controller.signal);
    if (controller.signal.aborted) return;
    const summary = groundResumeSuggestion(facts, suggestions, task);
    if (!summary) throw new ApiError(422, "The suggestion could not be verified against the selected facts. Try again or use local wording.");
    return res.json({ summary });
  } catch (error) {
    if (controller.signal.aborted) return;
    if (error instanceof ApiError) throw error;
    if (error instanceof GroqResponseError) {
      if (error.status === 429) {
        hostedBudget.pause(error.retryAfter);
        res.set("Retry-After", String(error.retryAfter));
        throw new ApiError(429, "AI requests are temporarily limited. Try again later or use local wording.");
      }
      throw new ApiError(503, "AI suggestions are temporarily unavailable. Use local wording or try again later.");
    }
    if (error?.name === "TimeoutError") throw new ApiError(504, "The writing service took too long to respond.");
    throw new ApiError(502, "The writing service did not respond successfully.");
  } finally {
    res.off("close", cancel);
    hostedBudget.finish(account);
  }
});

export const saveResume = asyncHandler(async (req, res) => {
  if (req.user.ageBand === "teen") throw new ApiError(403, "Save your practice resume in this browser instead.");
  const { resumeText, summarizedText, font, theme, type } = req.body ?? {};
  if (typeof resumeText !== "string" || !resumeText.trim() || resumeText.length > 12000 ||
      [summarizedText, font, theme, type].some((value) => value !== undefined && (typeof value !== "string" || value.length > 12000))) {
    throw new ApiError(400, "Enter valid resume content");
  }
  await Resume.create({ userId: req.user._id, resumeText, summarizedText, font, theme, type });
  res.status(201).json({ message: "Resume saved successfully" });
});
