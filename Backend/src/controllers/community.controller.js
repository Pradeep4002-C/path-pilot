import CommunityPost from "../models/community.model.js";
import mongoose from "mongoose";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { publicAvatarUrl } from "../lib/cloudinary.js";
import User from "../models/User.model.js";
import { adultAccountFilter } from "../lib/accountEligibility.js";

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

const authorProjection = {
  select: "_id fullName profilePic",
  match: adultAccountFilter(),
};

const populated = (query) => query.populate([
  { path: "userId", ...authorProjection },
  { path: "likes", select: "fullName", match: adultAccountFilter() },
  { path: "comments.userId", ...authorProjection },
]);

// Legacy records stay intact. Until their authors confirm adult eligibility,
// their identities and contributions must not appear in the adult community.
function visiblePost(post) {
  if (!post?.userId) return null;
  const result = post.toJSON();
  const author = (person) => ({ _id: person._id, fullName: person.fullName, profilePic: publicAvatarUrl(person.profilePic) });
  result.userId = author(post.userId);
  result.comments = post.comments.filter((comment) => comment.userId).map((comment) => ({ ...comment.toJSON(), userId: author(comment.userId) }));
  result.likes = result.likes.filter(Boolean);
  result.commentCount = result.comments.length;
  result.likeCount = result.likes.length;
  return result;
}

export async function visibleDiscussion(id) {
  const post = await CommunityPost.findOne({ _id: id, moderationHiddenAt: null }).select("userId");
  return post && await User.exists({ _id: post.userId, ...adultAccountFilter() });
}

export const getPosts = asyncHandler(async (req, res) => {
  const posts = await populated(CommunityPost.find({ moderationHiddenAt: null }).sort({ createdAt: -1 }));
  res.json(posts.map(visiblePost).filter(Boolean));
});

export const createPost = asyncHandler(async (req, res) => {
  const post = await CommunityPost.create({ ...editableFields(req.body), userId: req.user._id });
  res.status(201).json(visiblePost(await populated(post)));
});

export const updatePost = asyncHandler(async (req, res) => {
  const fields = editableFields(req.body);
  if (!Object.keys(fields).length) throw new ApiError(400, "No editable fields were supplied");
  const post = await populated(CommunityPost.findOneAndUpdate(
    { _id: postId(req), userId: req.user._id, moderationHiddenAt: null },
    { $set: fields },
    { returnDocument: "after", runValidators: true }
  ));
  if (!post) throw new ApiError(404, "Post not found");
  res.json(visiblePost(post));
});

export const deletePost = asyncHandler(async (req, res) => {
  const post = await CommunityPost.findOneAndDelete({ _id: postId(req), userId: req.user._id });
  if (!post) throw new ApiError(404, "Post not found");
  res.json({ message: "Post deleted successfully" });
});

export const toggleLike = asyncHandler(async (req, res) => {
  const id = postId(req);
  if (!await visibleDiscussion(id)) throw new ApiError(404, "Post not found");
  const userId = req.user._id;
  const likes = { $ifNull: ["$likes", []] };
  const post = await populated(CommunityPost.findOneAndUpdate({ _id: id, moderationHiddenAt: null }, [{
    $set: {
      likes: {
        $cond: [
          { $in: [userId, likes] },
          { $setDifference: [likes, [userId]] },
          { $setUnion: [likes, [userId]] },
        ],
      },
    },
  }], { returnDocument: "after", updatePipeline: true }));
  if (!post) throw new ApiError(404, "Post not found");
  res.json(visiblePost(post));
});

export const addComment = asyncHandler(async (req, res) => {
  const id = postId(req);
  if (!await visibleDiscussion(id)) throw new ApiError(404, "Post not found");
  const { content } = req.body ?? {};
  if (typeof content !== "string" || !content.trim() || content.trim().length > 1000) {
    throw new ApiError(400, "Enter a comment between 1 and 1000 characters");
  }
  const post = await populated(CommunityPost.findOneAndUpdate(
    { _id: id, moderationHiddenAt: null },
    { $push: { comments: { userId: req.user._id, content: content.trim() } } },
    { returnDocument: "after", runValidators: true }
  ));
  if (!post) throw new ApiError(404, "Post not found");
  res.json(visiblePost(post));
});
