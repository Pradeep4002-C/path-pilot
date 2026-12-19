import User from "../models/User.model.js";
import { ApiError } from "../utils/ApiError.js";
import { activeSessionExpiry, requestToken, sessionUnavailable, verifySessionToken } from "../lib/authSession.js";
import { accountAccess } from "../lib/accountEligibility.js";

export function matchesExpectedAccount(req, res, userId) {
  const expected = req.get("X-PathPilot-Account");
  if (expected !== undefined && expected !== userId) {
    res.status(409).json({ code: "ACCOUNT_CHANGED", message: "The signed-in account changed. Review your workspace and try again." });
    return false;
  }
  return true;
}

export async function authenticateRoute(req, res, next) {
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
    req.accountAccess = await accountAccess(user);
    next();
  } catch {
    next(sessionUnavailable());
  }
}

export function protectRoute(req, res, next) {
  return authenticateRoute(req, res, (error) => {
    if (error) return next(error);
    if (!req.accountAccess.workspace) {
      return res.status(403).json({ code: "ELIGIBILITY_REQUIRED", message: "Review your account eligibility before using the private workspace." });
    }
    next();
  });
}

export function requireCollaboration(req, res, next) {
  if (!req.accountAccess.collaboration) return res.status(403).json({ code: "FEATURE_UNAVAILABLE", message: "Community and calls are unavailable for this account." });
  next();
}

export function requireAvatar(req, res, next) {
  if (!req.accountAccess.avatar) return res.status(403).json({ code: "FEATURE_UNAVAILABLE", message: "Profile photo uploads are unavailable for this account." });
  next();
}
