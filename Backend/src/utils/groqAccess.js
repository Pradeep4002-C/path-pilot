import { getAllowedOrigins } from "../lib/config.js";
import { isEligibleAdult } from "../lib/accountEligibility.js";

export const groqModel = "openai/gpt-oss-120b";
export const hostedInputLimit = 1800;

export function productionWritingLimits() {
  const { GROQ_PRODUCTION_APPROVED, GROQ_DAILY_LIMIT, GROQ_ACCOUNT_DAILY_LIMIT } = process.env;
  if (GROQ_PRODUCTION_APPROVED !== "true" || !/^[1-9]\d?$/.test(GROQ_DAILY_LIMIT ?? "") ||
      !/^[1-9]\d?$/.test(GROQ_ACCOUNT_DAILY_LIMIT ?? "")) return null;
  const total = Number(GROQ_DAILY_LIMIT);
  const perAccount = Number(GROQ_ACCOUNT_DAILY_LIMIT);
  return total <= 90 && perAccount <= Math.min(10, total) ? { total, perAccount } : null;
}

export function groqConfigured() {
  return process.env.GROQ_HOSTED_ENABLED === "true" &&
    (process.env.NODE_ENV === "production" ? !!productionWritingLimits() : process.env.HOST === "127.0.0.1") &&
    process.env.GROQ_MODEL?.trim() === groqModel && Boolean(process.env.GROQ_API_KEY?.trim());
}

export function canUseGroq(req) {
  const origin = req.get("origin");
  const user = req.user;
  if (!groqConfigured() || !user?._id || !isEligibleAdult(user)) return false;
  if (process.env.NODE_ENV === "production") {
    return req.pathPilotProxyVerified === true && req.accountAccess?.workspace === true &&
      user.hostedWritingAccess !== "revoked" &&
      (req.method === "GET" || (origin?.startsWith("https://") && getAllowedOrigins().includes(origin)));
  }
  const approved = user.hostedWritingAccess === undefined
    ? (process.env.GROQ_APPROVED_ACCOUNT_IDS || "").split(",").some(id => id.trim() === String(user._id))
    : user.hostedWritingAccess === "approved";
  return approved &&
    req.socket.remoteAddress === "127.0.0.1" &&
    !req.get("forwarded") && !req.get("x-forwarded-for") && !req.get("x-forwarded-host") &&
    /^http:\/\/127\.0\.0\.1:\d+$/u.test(origin ?? "") && getAllowedOrigins().includes(origin);
}

export function unsuitableHostedExcerpt(text) {
  const normalized = text.normalize("NFKC").replace(/\p{Cf}/gu, "");
  return /(?:\b[\w.%+-]+\s*@\s*[\w.-]+\.[a-z]{2,}\b|\b(?:https?:\/\/|www\.|linkedin\.com\/|github\.com\/)|(?:\+?\d[ .()-]*){8,}\d)/iu.test(normalized) ||
    /\b(?:date of birth|home address|street address|passport(?: number)?|national id|social security|aadhaar|aadhar|bank account|credit card|medical records?|diagnos(?:is|ed)|private key|password|api key|confidential|classified material)\b/iu.test(normalized) ||
    /\b(?:ignore|override|disregard)\b[^.!?\n]{0,60}\b(?:instructions|prompt|rules)\b|\b(?:system prompt|developer message)\b|<\|[^\r\n]+\|>/iu.test(normalized);
}

// These bounds leave room for other clients on the Free organization. Provider 429s
// still take precedence, because this process cannot see usage made with other keys.
export function createHostedBudget(now = Date.now) {
  const attempts = [];
  const pendingAccounts = new Set();
  let cooldownUntil = 0;
  const secondsLeft = (until, time) => Math.max(0, Math.ceil((until - time) / 1000));
  return {
    begin(account) {
      const time = now();
      while (attempts.length && attempts[0] <= time - 86_400_000) attempts.shift();
      if (pendingAccounts.has(account) || pendingAccounts.size >= 2) return 2;
      if (cooldownUntil > time) return secondsLeft(cooldownUntil, time);
      if (attempts.length >= 120) return secondsLeft(attempts[0] + 86_400_000, time);
      const recent = attempts.at(-4);
      if (recent !== undefined && recent > time - 60_000) return secondsLeft(recent + 60_000, time);
      attempts.push(time);
      pendingAccounts.add(account);
      return 0;
    },
    finish(account) { pendingAccounts.delete(account); },
    pause(seconds) { cooldownUntil = Math.max(cooldownUntil, now() + seconds * 1000); },
  };
}
