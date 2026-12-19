import mongoose from "mongoose";
import { setTimeout as delay } from "node:timers/promises";
import User from "../models/User.model.js";
import Bookmark from "../models/bookmark.model.js";
import InterviewProgress from "../models/interviewProgress.model.js";
import AuthSession from "../models/AuthSession.model.js";
import Application from "../models/application.model.js";
import CommunityPost from "../models/community.model.js";
import Goal from "../models/goal.model.js";
import Resume from "../models/resume.model.js";
import GuardianConsent from "../models/GuardianConsent.model.js";
import WritingQuota from "../models/WritingQuota.model.js";

const transientNetworkCodes = new Set([
  "EAI_AGAIN", "ECONNREFUSED", "ECONNRESET", "ETIMEDOUT", "EHOSTUNREACH", "ENETUNREACH",
]);

function isTransientNetworkFailure(error) {
  const servers = error.reason?.servers;
  const failures = servers ? [...servers.values()].map((server) => server.error).filter(Boolean) : [error];
  return failures.length > 0 && failures.every((failure) =>
    transientNetworkCodes.has(failure.code ?? failure.cause?.code) ||
    failure.name === "MongoNetworkTimeoutError");
}

export async function ConnectDB({ attempts = 1 } = {}) {
  const timeout = process.env.NODE_ENV === "production" ? 8000 : 5000;
  for (let attempt = 1; ; attempt++) {
    try {
      await mongoose.connect(process.env.MONGODB_URI, {
        serverSelectionTimeoutMS: timeout,
        connectTimeoutMS: timeout,
        maxPoolSize: 20,
      });
      break;
    } catch (error) {
      if (attempt >= attempts || !isTransientNetworkFailure(error)) throw error;
      console.warn(`MongoDB connection attempt ${attempt} of ${attempts} failed with a transient network error. Retrying.`);
      await delay(attempt * 1000);
    }
  }
  const models = [User, AuthSession, Goal, Resume, CommunityPost, Application, InterviewProgress, Bookmark, GuardianConsent, WritingQuota];
  await Promise.all(models.map((model) => model.init()));
}
