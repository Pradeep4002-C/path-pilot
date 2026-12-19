import { createHash } from "node:crypto";
import GuardianConsent from "../models/GuardianConsent.model.js";
import { ApiError } from "../utils/ApiError.js";

export const policyVersion = "2026-12-19";
export const normalizeEmail = (value) => typeof value === "string" ? value.trim().toLowerCase() : "";
export const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const digest = (value) => createHash("sha256").update(value).digest("hex");
export const youthAccountsEnabled = () => process.env.YOUTH_ACCOUNTS_ENABLED === "true";
export const adultCollaborationEnabled = () => process.env.ADULT_COLLABORATION_ENABLED === "true" ||
  (process.env.ADULT_COLLABORATION_ENABLED !== "false" && process.env.NODE_ENV !== "production");
export const adultAvatarsEnabled = () => process.env.ADULT_AVATARS_ENABLED === "true" ||
  (process.env.ADULT_AVATARS_ENABLED !== "false" && process.env.NODE_ENV !== "production");

export const adultAccountFilter = () => ({ ageBand: "adult", acceptedPolicyVersion: policyVersion, accessSuspendedAt: null });
export const isEligibleAdult = (user) => user?.ageBand === "adult" &&
  user.acceptedPolicyVersion === policyVersion && !user.accessSuspendedAt;

export function enrollmentOptions() {
  return { policyVersion, youthEnrollmentOpen: youthAccountsEnabled() };
}

function activeConsent(email) {
  return { emailDigest: digest(normalizeEmail(email)), policyVersion, revokedAt: null, consentExpiresAt: { $gt: new Date() } };
}

export async function accountAccess(user) {
  const base = { ...enrollmentOptions(), ageBand: user.ageBand ?? null, workspace: false, collaboration: false, avatar: false };
  if (user.accessSuspendedAt) return { ...base, status: "suspended" };
  if (user.acceptedPolicyVersion !== policyVersion) return { ...base, status: "review" };
  if (isEligibleAdult(user)) {
    if (await GuardianConsent.exists({ emailDigest: digest(normalizeEmail(user.email)), adultTransitionAt: null })) {
      return { ...base, status: "guardian-required" };
    }
    return { ...base, status: "eligible", workspace: true,
      collaboration: adultCollaborationEnabled(), avatar: adultAvatarsEnabled() };
  }
  if (user.ageBand === "teen") {
    if (!youthAccountsEnabled()) return { ...base, status: "youth-unavailable" };
    if (await GuardianConsent.exists({ _id: user._id, ...activeConsent(user.email) })) {
      return { ...base, status: "eligible", workspace: true };
    }
    return { ...base, status: "guardian-required" };
  }
  return { ...base, status: "review" };
}

export function validateEligibilityChoice(body) {
  const { ageBand, acceptedPolicies, policyVersion: version, guardianInvitation } = body ?? {};
  if (acceptedPolicies !== true || version !== policyVersion) {
    throw new ApiError(400, "Review and accept the current privacy notice and terms.");
  }
  if (!["adult", "teen"].includes(ageBand)) throw new ApiError(403, "This age group can use public resources without an account.");
  if (ageBand === "teen" && !youthAccountsEnabled()) throw new ApiError(403, "Student accounts requiring guardian permission are not open yet. Public resources are available.");
  if (ageBand === "teen" && (typeof guardianInvitation !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(guardianInvitation))) {
    throw new ApiError(403, "A current guardian invitation is required. Contact support with your parent or guardian.");
  }
}

export async function eligibilityDeclaration(body, email, existingUser = null) {
  validateEligibilityChoice(body);
  const { ageBand, guardianInvitation } = body;
  if (existingUser?.ageBand && existingUser.ageBand !== ageBand) {
    throw new ApiError(403, "Contact support to review a change to your account eligibility.");
  }
  if (ageBand === "adult") {
    // An operator-recorded youth case cannot be bypassed by claiming adulthood.
    if (guardianInvitation || await GuardianConsent.exists({ emailDigest: digest(email), adultTransitionAt: null })) {
      throw new ApiError(403, "Contact support to review account eligibility.");
    }
    return { ageBand, acceptedPolicyVersion: policyVersion, acceptedPolicyAt: new Date() };
  }
  const grant = await GuardianConsent.findOne({ ...activeConsent(email), invitationHash: digest(guardianInvitation), invitationExpiresAt: { $gt: new Date() } });
  if (!grant || (existingUser && String(grant._id) !== String(existingUser._id))) {
    throw new ApiError(403, "A current guardian invitation is required. Contact support with your parent or guardian.");
  }
  return { _id: grant._id, ageBand, acceptedPolicyVersion: policyVersion, acceptedPolicyAt: new Date() };
}
