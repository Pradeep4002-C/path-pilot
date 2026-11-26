import mongoose from "mongoose";

const progress = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  questionId: { type: String, required: true },
  practiced: { type: Boolean, default: false },
  revision: { type: Boolean, default: false },
  notes: { type: String, maxlength: 1500, default: "" },
}, { timestamps: true });
progress.index({ userId: 1, questionId: 1 }, { unique: true });
progress.index({ userId: 1, updatedAt: -1 });

export default mongoose.model("InterviewProgress", progress);
