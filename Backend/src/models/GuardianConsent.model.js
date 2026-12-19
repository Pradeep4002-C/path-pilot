import mongoose from "mongoose";

// The consent ID is also the reserved account ID. It prevents a grant from
// creating more than one account, even if two signup requests race.
const guardianConsentSchema = new mongoose.Schema({
  emailDigest: { type: String, required: true, unique: true },
  invitationHash: { type: String, required: true, select: false },
  invitationExpiresAt: { type: Date, required: true },
  consentExpiresAt: { type: Date, required: true },
  policyVersion: { type: String, required: true },
  verificationMethod: { type: String, enum: ["reliable-details", "authorised-token"], required: true },
  caseReference: { type: String, required: true },
  approvedAt: { type: Date, required: true },
  revokedAt: { type: Date, default: null },
  adultTransitionAt: Date,
  adultCaseReference: String,
}, { versionKey: false, writeConcern: { w: "majority" } });

guardianConsentSchema.index({ invitationHash: 1 });

export default mongoose.model("GuardianConsent", guardianConsentSchema);
