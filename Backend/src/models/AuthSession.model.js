import mongoose from "mongoose";

const socketTicketUse = new mongoose.Schema({
  id: { type: String, required: true },
  expiresAt: { type: Date, required: true },
}, { _id: false });

const authSessionSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, required: true, ref: "User" },
  expiresAt: { type: Date, required: true },
  revokedAt: { type: Date, default: null },
  usedSocketTickets: { type: [socketTicketUse], default: undefined },
}, { bufferCommands: false, versionKey: false, writeConcern: { w: "majority" } });

authSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model("AuthSession", authSessionSchema);
