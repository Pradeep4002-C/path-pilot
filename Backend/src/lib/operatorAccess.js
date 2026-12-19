import { randomBytes } from "node:crypto";
import mongoose from "mongoose";
import User from "../models/User.model.js";
import GuardianConsent from "../models/GuardianConsent.model.js";
import AuthSession from "../models/AuthSession.model.js";
import CommunityPost from "../models/community.model.js";
import { digest, normalizeEmail, emailPattern, policyVersion } from "./accountEligibility.js";

const validCase = (value) => typeof value === "string" && /^[A-Za-z0-9_-]{4,64}$/.test(value);

export async function issueGuardianInvitation(email, caseReference, verificationMethod) {
  const normalized = normalizeEmail(email);
  if (normalized.length > 254 || !emailPattern.test(normalized) || !validCase(caseReference) ||
      !["reliable-details", "authorised-token"].includes(verificationMethod)) throw new Error("Invalid invitation details.");
  const emailDigest = digest(normalized);
  const existing = await User.findOne({ email: normalized }).collation({ locale: "en", strength: 2 }).select("_id ageBand accessSuspendedAt");
  const prior = await GuardianConsent.findOne({ emailDigest });
  if (existing?.ageBand === "adult" || existing?.accessSuspendedAt || prior?.adultTransitionAt) throw new Error("Account requires a separate operator review.");
  if (existing && prior && !prior._id.equals(existing._id)) throw new Error("Account and consent record require review.");
  const accountId = existing?._id ?? prior?._id ?? new mongoose.Types.ObjectId();
  const invitation = randomBytes(32).toString("base64url");
  const now = new Date();
  await GuardianConsent.findOneAndUpdate({ _id: accountId, emailDigest }, { $set: {
    invitationHash: digest(invitation), invitationExpiresAt: new Date(+now + 72 * 60 * 60 * 1000),
    consentExpiresAt: new Date(+now + 365 * 24 * 60 * 60 * 1000), approvedAt: now,
    policyVersion, verificationMethod, caseReference, revokedAt: null,
  } }, { upsert: true, runValidators: true, setDefaultsOnInsert: true });
  return { accountId: String(accountId), invitation };
}

async function revokeSessions(accountId) {
  await AuthSession.updateMany({ userId: accountId, revokedAt: null }, { $set: { revokedAt: new Date() } });
}

export async function revokeGuardianConsent(accountId) {
  const result = await GuardianConsent.updateOne({ _id: accountId }, { $set: { revokedAt: new Date() } });
  if (!result.matchedCount) throw new Error("Consent record not found.");
  await revokeSessions(accountId);
}

export async function transitionToAdult(accountId, caseReference) {
  if (!validCase(caseReference)) throw new Error("An operator case reference is required.");
  const user = await User.findById(accountId).select("ageBand acceptedPolicyVersion accessSuspendedAt");
  if (!user || (user.ageBand !== "teen" && !(user.ageBand === "adult" && !user.acceptedPolicyVersion)) || user.accessSuspendedAt) {
    throw new Error("Account requires a separate operator review.");
  }
  const grant = await GuardianConsent.updateOne({ _id: accountId }, { $set: {
    revokedAt: new Date(), adultTransitionAt: new Date(), adultCaseReference: caseReference,
  } });
  if (!grant.matchedCount) throw new Error("Consent record not found.");
  await User.updateOne({ _id: accountId }, { $set: { ageBand: "adult" }, $unset: { acceptedPolicyVersion: 1, acceptedPolicyAt: 1 } });
  await revokeSessions(accountId);
}

export async function suspendAccount(accountId, suspended) {
  const result = await User.updateOne({ _id: accountId }, suspended
    ? { $set: { accessSuspendedAt: new Date() } } : { $unset: { accessSuspendedAt: 1 } });
  if (!result.matchedCount) throw new Error("Account not found.");
  if (suspended) await revokeSessions(accountId);
}

export async function hideDiscussion(postId, hidden) {
  const result = await CommunityPost.updateOne({ _id: postId }, hidden
    ? { $set: { moderationHiddenAt: new Date() } } : { $unset: { moderationHiddenAt: 1 } });
  if (!result.matchedCount) throw new Error("Discussion not found.");
}
