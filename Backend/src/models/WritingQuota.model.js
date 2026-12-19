import mongoose from "mongoose";

const attempt = new mongoose.Schema({ account: String, at: Date }, { _id: false });
const schema = new mongoose.Schema({
  _id: String,
  attempts: [attempt],
  expiresAt: Date,
}, { versionKey: false, bufferCommands: false, writeConcern: { w: "majority" } });

schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export default mongoose.model("WritingQuota", schema);
