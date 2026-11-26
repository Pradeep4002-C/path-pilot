import mongoose from "mongoose";

export const applicationStages = ["Saved", "Applied", "Assessment", "Interview", "Offer received", "Accepted", "Rejected", "Withdrawn"];
export const workModes = ["On-site", "Remote", "Hybrid"];

const application = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  company: { type: String, required: true, maxlength: 160 },
  title: { type: String, required: true, maxlength: 160 },
  stage: { type: String, enum: applicationStages, default: "Saved", required: true },
  appliedOn: { type: Date, default: null },
  deadline: { type: Date, default: null },
  nextEventOn: { type: Date, default: null },
  location: { type: String, maxlength: 160, default: "" },
  workMode: { type: String, enum: ["", ...workModes], default: "" },
  notes: { type: String, maxlength: 5000, default: "" },
  url: { type: String, maxlength: 2048, default: "" },
  compensation: { type: String, maxlength: 160, default: "" },
}, { timestamps: true });

application.index({ userId: 1, updatedAt: -1, _id: -1 });
application.index({ userId: 1, stage: 1, deadline: 1 });
export default mongoose.model("Application", application);
