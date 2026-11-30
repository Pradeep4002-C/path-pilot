import mongoose from "mongoose";
import User from "../models/User.model.js";
import Bookmark from "../models/bookmark.model.js";
import InterviewProgress from "../models/interviewProgress.model.js";
import AuthSession from "../models/AuthSession.model.js";
import Application from "../models/application.model.js";
import CommunityPost from "../models/community.model.js";
import Goal from "../models/goal.model.js";
import Resume from "../models/resume.model.js";

export async function ConnectDB() {
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  const models = [User, AuthSession, Goal, Resume, CommunityPost, Application, InterviewProgress, Bookmark];
  await Promise.all(models.map((model) => model.init()));
}
