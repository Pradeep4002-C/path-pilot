import mongoose from "mongoose";
import User from "../models/User.model.js";
import Bookmark from "../models/bookmark.model.js";
import InterviewProgress from "../models/interviewProgress.model.js";

export async function ConnectDB() {
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  await Promise.all([User.init(), Bookmark.init(), InterviewProgress.init()]);
}
