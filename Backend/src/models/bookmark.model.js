import mongoose from "mongoose";

const bookmark = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  postId: { type: mongoose.Schema.Types.ObjectId, ref: "CommunityPost", required: true },
}, { timestamps: { createdAt: true, updatedAt: false } });
bookmark.index({ userId: 1, postId: 1 }, { unique: true });
bookmark.index({ userId: 1, createdAt: -1, _id: -1 });
bookmark.index({ postId: 1 });

export default mongoose.model("Bookmark", bookmark);
