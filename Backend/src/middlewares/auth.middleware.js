import User from "../models/User.model.js";
import { ApiError } from "../utils/ApiError.js";
import { activeSessionExpiry, requestToken, sessionUnavailable, verifySessionToken } from "../lib/authSession.js";

export function matchesExpectedAccount(req, res, userId) {
  const expected = req.get("X-PathPilot-Account");
  if (expected !== undefined && expected !== userId) {
    res.status(409).json({ code: "ACCOUNT_CHANGED", message: "The signed-in account changed. Review your workspace and try again." });
    return false;
  }
  return true;
}

export async function protectRoute(req, res, next) {
  const claims = verifySessionToken(requestToken(req));
  const invalid = () => next(new ApiError(401, "Your session has expired or is invalid"));
  if (!claims) return invalid();
  try {
    const expiresAt = await activeSessionExpiry(claims);
    if (expiresAt === null) return invalid();
    const user = await User.findById(claims.userId).select("-password");
    if (!user || expiresAt <= Date.now()) return invalid();
    if (!matchesExpectedAccount(req, res, user.id)) return;
    req.user = user;
    req.authSession = claims;
    next();
  } catch {
    next(sessionUnavailable());
  }
}
