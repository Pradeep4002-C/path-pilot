import mongoose from "mongoose";
import User from "../models/User.model.js";

export async function ConnectDB() {
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  await User.init();
}
