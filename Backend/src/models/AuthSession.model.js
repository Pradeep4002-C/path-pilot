import mongoose from "mongoose";

const authSessionSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, required: true, ref: "User" },
  expiresAt: { type: Date, required: true },
  revokedAt: { type: Date, default: null },
}, { bufferCommands: false, versionKey: false, writeConcern: { w: "majority" } });

authSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model("AuthSession", authSessionSchema);
