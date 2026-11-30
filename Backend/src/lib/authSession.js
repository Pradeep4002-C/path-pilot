import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import AuthSession from "../models/AuthSession.model.js";
import { ApiError } from "../utils/ApiError.js";

const lifetimeSeconds = 7 * 24 * 60 * 60;
const sessionIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export const sessionUnavailable = () => new ApiError(503, "Account service is temporarily unavailable");

const cookieOptions = () => ({
  httpOnly: true,
  sameSite: "strict",
  secure: process.env.NODE_ENV === "production",
  path: "/",
});

export async function issueSession(userId, res) {
  const sid = randomUUID();
  const exp = Math.floor(Date.now() / 1000) + lifetimeSeconds;
  const token = jwt.sign({ userId: String(userId), sid, exp }, process.env.JWT_SECRET, { algorithm: "HS256" });
  try {
    await AuthSession.create({ _id: sid, userId, expiresAt: new Date(exp * 1000) });
  } catch {
    throw sessionUnavailable();
  }
  res.cookie("jwt", token, { ...cookieOptions(), maxAge: Math.max(0, exp * 1000 - Date.now()) });
}

export const clearSession = (res) => res.clearCookie("jwt", cookieOptions());

export const requestToken = (req) =>
  req.cookies.jwt || req.get("Authorization")?.match(/^Bearer\s+(\S+)$/i)?.[1];

export function verifySessionToken(token) {
  if (typeof token !== "string") return null;
  try {
    const claims = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
    if (typeof claims.userId === "string" && mongoose.isObjectIdOrHexString(claims.userId) &&
        typeof claims.sid === "string" && sessionIdPattern.test(claims.sid) && Number.isSafeInteger(claims.exp)) {
      return { userId: claims.userId, sid: claims.sid, exp: claims.exp };
    }
  } catch {
    // Invalid or expired credentials have no active session.
  }
  return null;
}

export async function activeSessionExpiry({ sid, userId, exp }) {
  const tokenExpiry = exp * 1000;
  if (tokenExpiry <= Date.now()) return null;
  const row = await AuthSession.findOne({
    _id: sid, userId, revokedAt: null, expiresAt: { $gt: new Date() },
  }).select("expiresAt").read("primary").maxTimeMS(3000).lean();
  if (!row) return null;
  const expiresAt = Math.min(row.expiresAt.getTime(), tokenExpiry);
  return expiresAt > Date.now() ? expiresAt : null;
}

export async function revokeSession({ sid, userId }) {
  try {
    await AuthSession.updateOne(
      { _id: sid, userId, revokedAt: null },
      { $set: { revokedAt: new Date() } },
      { maxTimeMS: 3000 },
    );
  } catch {
    throw sessionUnavailable();
  }
}
