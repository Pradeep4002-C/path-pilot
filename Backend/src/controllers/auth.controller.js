import User from "../models/User.model.js";
import GuardianConsent from "../models/GuardianConsent.model.js";
import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";
import { clearSession, issueSession, requestToken, revokeSession, verifySessionToken } from "../lib/authSession.js";
import { avatarService } from "../lib/cloudinary.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { matchesExpectedAccount } from "../middlewares/auth.middleware.js";
import { accountAccess, digest, eligibilityDeclaration, emailPattern, enrollmentOptions, normalizeEmail, policyVersion, validateEligibilityChoice, youthAccountsEnabled } from "../lib/accountEligibility.js";

const account = async (user, access = null) => {
  const eligibility = access ?? await accountAccess(user);
  const { _id, fullName, email, profilePic, createdAt } = user;
  return { _id, fullName, email, profilePic: eligibility.ageBand === "adult" ? profilePic : "", createdAt, eligibility };
};

// The exact lookup uses the current unique index. The fallback keeps older mixed-case accounts accessible.
async function findAccount(email) {
  return await User.findOne({ email }) ||
    await User.findOne({ email }).collation({ locale: "en", strength: 2 });
}

export const signup = asyncHandler(async (req, res) => {
  validateEligibilityChoice(req.body);
  const { email, fullName, password } = req.body ?? {};
  const normalized = normalizeEmail(email);
  const name = typeof fullName === "string" ? fullName.trim() : "";
  if (!name || name.length > 100 || normalized.length > 254 || !emailPattern.test(normalized)) {
    return res.status(400).json({ message: "Enter a valid email and a name of up to 100 characters" });
  }
  if (typeof password !== "string" || password.length < 6 || Buffer.byteLength(password) > 72) {
    return res.status(400).json({ message: "Use a password of at least 6 characters and at most 72 UTF-8 bytes" });
  }

  const duplicate = () => res.status(400).json({ message: "An account already exists for that email" });
  if (await findAccount(normalized)) return duplicate();
  const declaration = await eligibilityDeclaration(req.body, normalized);
  const passwordHash = await bcrypt.hash(password, 10);
  let user;
  try {
    user = await User.create({ email: normalized, fullName: name, password: passwordHash, ...declaration });
  } catch (error) {
    if (error.code === 11000) return duplicate();
    throw error;
  }
  await issueSession(user._id, res);
  res.status(201).json(await account(user));
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body ?? {};
  const normalized = normalizeEmail(email);
  if (!normalized || normalized.length > 254 || typeof password !== "string" || !password || password.length > 4096) {
    return res.status(400).json({ message: "Enter your email and password" });
  }
  const user = await findAccount(normalized);
  if (!user || !await bcrypt.compare(password, user.password)) {
    return res.status(400).json({ message: "Email or password is incorrect" });
  }
  await issueSession(user._id, res);
  res.status(200).json(await account(user));
});

export const eligibilityOptions = (_req, res) => res.json(enrollmentOptions());

export const checkGuardianInvitation = asyncHandler(async (req, res) => {
  const { invitation } = req.body ?? {};
  const now = new Date();
  if (!youthAccountsEnabled() || typeof invitation !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(invitation) ||
      !await GuardianConsent.exists({ invitationHash: digest(invitation), policyVersion, revokedAt: null,
        invitationExpiresAt: { $gt: now }, consentExpiresAt: { $gt: now } })) {
    return res.status(403).json({ message: "A current guardian invitation is required. Contact support with your parent or guardian." });
  }
  res.json({ eligible: true });
});

export const confirmEligibility = asyncHandler(async (req, res) => {
  if (req.user.accessSuspendedAt) return res.status(403).json({ message: "Contact support to review this account." });
  if (req.accountAccess.workspace) return res.json(await account(req.user, req.accountAccess));
  const declaration = await eligibilityDeclaration(req.body, normalizeEmail(req.user.email), req.user);
  const { ageBand, acceptedPolicyVersion, acceptedPolicyAt } = declaration;
  const user = await User.findOneAndUpdate({ _id: req.user._id, ageBand: req.user.ageBand ?? null, accessSuspendedAt: null },
    { $set: { ageBand, acceptedPolicyVersion, acceptedPolicyAt } }, { returnDocument: "after", runValidators: true });
  if (!user) return res.status(409).json({ message: "Account eligibility changed. Sign in again and retry." });
  res.json(await account(user));
});

export const logout = asyncHandler(async (req, res) => {
  const session = verifySessionToken(requestToken(req));
  if (session && !matchesExpectedAccount(req, res, session.userId)) return;
  if (session) {
    await revokeSession(session);
    req.app.get("disconnectSession")?.(session.sid, session.userId);
  }
  clearSession(res);
  res.status(200).json({ message: "Logged out successfully" });
});

const maxAvatarBytes = 2 * 1024 * 1024;

function isAvatar(value) {
  if (typeof value !== "string") return false;
  const match = value.match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/);
  if (!match) return false;
  const [, type, encoded] = match;
  if (encoded.length % 4 || encoded.length > Math.ceil(maxAvatarBytes / 3) * 4) return false;
  const image = Buffer.from(encoded, "base64");
  if (image.length > maxAvatarBytes) return false;
  if (type === "png") return image.subarray(0, 8).toString("hex") === "89504e470d0a1a0a";
  if (type === "jpeg") return image.subarray(0, 3).toString("hex") === "ffd8ff";
  return image.toString("ascii", 0, 4) === "RIFF" && image.toString("ascii", 8, 12) === "WEBP";
}

export const updateProfile = asyncHandler(async (req, res) => {
  const { profilePic, accountId } = req.body ?? {};
  if (accountId !== undefined && accountId !== req.user.id) {
    return res.status(409).json({ message: "The signed-in account changed. Choose the photo again." });
  }
  if (!isAvatar(profilePic)) {
    return res.status(400).json({ message: "Choose a PNG, JPEG or WebP image up to 2 MB" });
  }
  const provider = avatarService();
  if (!provider) return res.status(503).json({ message: "Profile uploads are unavailable" });

  const publicId = `pathpilot-avatars/${req.user.id}/${randomUUID()}`;
  let upload;
  try {
    upload = await provider.uploader.upload(profilePic, {
      resource_type: "image", public_id: publicId, overwrite: false, timeout: 15000,
      asset_folder: process.env.CLOUDINARY_AVATAR_ASSET_FOLDER?.trim() || undefined,
    });
  } catch {
    return res.status(502).json({ message: "The profile photo could not be uploaded. Try again." });
  }
  const discardUnpublished = async () => {
    if (upload?.public_id !== publicId || upload.existing) return;
    try {
      await provider.uploader.destroy(publicId, { resource_type: "image", invalidate: true, timeout: 4000 });
    } catch {
      console.warn("Could not remove an unpublished PathPilot avatar");
    }
  };
  const url = typeof upload?.secure_url === "string" && URL.parse(upload.secure_url);
  const path = url ? url.pathname.split("/") : [];
  if (!url || url.origin !== "https://res.cloudinary.com" || url.username || url.password ||
      path[1] !== process.env.CLOUDINARY_CLOUD_NAME || path[2] !== "image" || path[3] !== "upload" || !/^v\d+$/.test(path[4]) ||
      upload.public_id !== publicId || upload.existing ||
      path.slice(5).join("/").replace(/\.[a-z0-9]+$/i, "") !== publicId) {
    await discardUnpublished();
    return res.status(502).json({ message: "The profile photo could not be uploaded. Try again." });
  }
  // A failed compare-and-set proves the newly allocated URL was never published.
  const updatedUser = await User.findOneAndUpdate(
    { _id: req.user._id, profilePic: req.user.profilePic || { $in: ["", null] } },
    { profilePic: url.href }, { returnDocument: "after" }
  ).select("_id fullName email profilePic createdAt ageBand acceptedPolicyVersion accessSuspendedAt");
  if (!updatedUser) {
    await discardUnpublished();
    if (!await User.exists({ _id: req.user._id })) return res.status(404).json({ message: "Account not found" });
    return res.status(409).json({ message: "Your photo changed in another session. Review the current photo and retry." });
  }
  req.app.get("publishAvatar")?.(updatedUser);
  res.status(200).json(await account(updatedUser));
});

export const checkAuth = asyncHandler(async (req, res) => res.status(200).json(await account(req.user, req.accountAccess)));
