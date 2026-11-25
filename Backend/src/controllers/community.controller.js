import CommunityPost from "../models/community.model.js";
import mongoose from "mongoose";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";

function postId(req) {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) throw new ApiError(400, "Invalid post ID");
  return req.params.id;
}

function editableFields(body) {
  const { title, content, category } = body ?? {};
  const fields = {};
  for (const [key, value] of Object.entries({ title, content, category })) {
    if (value === undefined) continue;
    if (typeof value !== "string" || !value.trim()) throw new ApiError(400, "Enter a title, content and category");
    fields[key] = value.trim();
  }
  return fields;
}

const populated = (query) => query.populate([
  { path: "userId", select: "fullName" },
  { path: "likes", select: "fullName" },
  { path: "comments.userId", select: "fullName" },
]);

export const getPosts = asyncHandler(async (req, res) => {
  res.json(await populated(CommunityPost.find().sort({ createdAt: -1 })));
});

export const createPost = asyncHandler(async (req, res) => {
  const post = await CommunityPost.create({ ...editableFields(req.body), userId: req.user._id });
  res.status(201).json(await populated(CommunityPost.findById(post._id)));
});

export const updatePost = asyncHandler(async (req, res) => {
  const fields = editableFields(req.body);
  if (!Object.keys(fields).length) throw new ApiError(400, "No editable fields were supplied");
  const post = await populated(CommunityPost.findOneAndUpdate(
    { _id: postId(req), userId: req.user._id },
    { $set: fields },
    { new: true, runValidators: true }
  ));
  if (!post) throw new ApiError(404, "Post not found");
  res.json(post);
});

export const deletePost = asyncHandler(async (req, res) => {
  const post = await CommunityPost.findOneAndDelete({ _id: postId(req), userId: req.user._id });
  if (!post) throw new ApiError(404, "Post not found");
  res.json({ message: "Post deleted successfully" });
});

export const toggleLike = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const likes = { $ifNull: ["$likes", []] };
  const post = await populated(CommunityPost.findByIdAndUpdate(postId(req), [{
    $set: {
      likes: {
        $cond: [
          { $in: [userId, likes] },
          { $setDifference: [likes, [userId]] },
          { $setUnion: [likes, [userId]] },
        ],
      },
    },
  }], { new: true }));
  if (!post) throw new ApiError(404, "Post not found");
  res.json(post);
});

export const addComment = asyncHandler(async (req, res) => {
  const { content } = req.body ?? {};
  if (typeof content !== "string" || !content.trim() || content.trim().length > 1000) {
    throw new ApiError(400, "Enter a comment between 1 and 1000 characters");
  }
  const post = await populated(CommunityPost.findByIdAndUpdate(
    postId(req),
    { $push: { comments: { userId: req.user._id, content: content.trim() } } },
    { new: true, runValidators: true }
  ));
  if (!post) throw new ApiError(404, "Post not found");
  res.json(post);
});
