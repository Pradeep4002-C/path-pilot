import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import User from "../models/User.model.js";
import { ApiError } from "../utils/ApiError.js";

export async function protectRoute(req, res, next) {
  const token = req.cookies.jwt || req.get("Authorization")?.match(/^Bearer\s+(\S+)$/i)?.[1];
  if (!token) return next(new ApiError(401, "Sign in to continue"));
  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
  } catch {
    return next(new ApiError(401, "Your session has expired or is invalid"));
  }
  if (!mongoose.isObjectIdOrHexString(decoded.userId)) {
    return next(new ApiError(401, "Invalid session"));
  }
  try {
    const user = await User.findById(decoded.userId).select("-password");
    if (!user) return next(new ApiError(401, "Sign in to continue"));
    req.user = user;
    next();
  } catch {
    next(new ApiError(503, "Account service is temporarily unavailable"));
  }
}
