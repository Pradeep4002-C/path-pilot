import { Router } from "express";
import mongoose from "mongoose";
import { protectRoute, requireCollaboration } from "../middlewares/auth.middleware.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import Application, { applicationStages, workModes } from "../models/application.model.js";
import InterviewProgress from "../models/interviewProgress.model.js";
import Bookmark from "../models/bookmark.model.js";
import CommunityPost from "../models/community.model.js";
import User from "../models/User.model.js";
import { adultAccountFilter } from "../lib/accountEligibility.js";
import { visibleDiscussion } from "../controllers/community.controller.js";
import { catalog, catalogVersion, questionIds } from "../data/interviewQuestions.js";

export const applicationRoutes = Router();
export const interviewRoutes = Router();
export const bookmarkRoutes = Router();
const pageSize = 100;

function objectId(value) {
  if (!mongoose.isObjectIdOrHexString(value)) throw new ApiError(400, "Invalid record ID");
  return value;
}

function plainBody(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new ApiError(400, "Enter valid fields");
  return body;
}

function day(value) {
  if (value === null || value === "") return null;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new ApiError(400, "Use a valid calendar date");
  const date = new Date(value + "T00:00:00.000Z");
  if (Number.isNaN(+date) || date.toISOString().slice(0, 10) !== value) throw new ApiError(400, "Use a valid calendar date");
  return date;
}

const lengths = { company: 160, title: 160, location: 160, notes: 5000, url: 2048, compensation: 160 };
function applicationFields(body, create) {
  const fields = {};
  for (const [key, value] of Object.entries(plainBody(body))) {
    if (Object.hasOwn(lengths, key)) {
      if (typeof value !== "string" || value.length > lengths[key]) throw new ApiError(400, `Enter a valid ${key}`);
      fields[key] = value.trim();
    } else if (["appliedOn", "deadline", "nextEventOn"].includes(key)) fields[key] = day(value);
    else if (key === "stage" && applicationStages.includes(value)) fields.stage = value;
    else if (key === "workMode" && ["", ...workModes].includes(value)) fields.workMode = value;
    else throw new ApiError(400, `Unsupported or invalid field: ${key.slice(0, 40)}`);
  }
  if (!Object.keys(fields).length || ["company", "title"].some((key) => (create || key in fields) && !fields[key])) {
    throw new ApiError(400, "Company name and job title are required");
  }
  if (fields.url) {
    let url;
    try { url = new URL(fields.url); } catch { throw new ApiError(400, "Enter an absolute HTTP or HTTPS opportunity URL"); }
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.href.length > lengths.url) {
      throw new ApiError(400, "Enter an HTTP or HTTPS opportunity URL without credentials");
    }
    fields.url = url.href;
  }
  return fields;
}

function queryPage(query) {
  const value = query.page;
  if (value === undefined) return 1;
  if (typeof value !== "string" || !/^[1-9]\d{0,3}$/.test(value)) throw new ApiError(400, "Invalid page");
  return Number(value);
}

async function applicationCounts(owner) {
  const counts = await Application.aggregate([{ $match: owner }, { $group: { _id: "$stage", count: { $sum: 1 } } }]);
  return { stages: Object.fromEntries(counts.map(({ _id, count }) => [_id, count])), total: counts.reduce((sum, { count }) => sum + count, 0) };
}

applicationRoutes.use(protectRoute);
applicationRoutes.get("/", asyncHandler(async (req, res) => {
  const page = queryPage(req.query);
  const owner = { userId: req.user._id };
  const { stage, search, sort } = req.query;
  if (stage !== undefined && !applicationStages.includes(stage)) throw new ApiError(400, "Invalid stage");
  if (search !== undefined && (typeof search !== "string" || search.length > 120)) throw new ApiError(400, "Invalid search");
  if (sort !== undefined && !["updated", "company", "deadline"].includes(sort)) throw new ApiError(400, "Invalid sort");
  const filter = stage ? { ...owner, stage } : { ...owner };
  if (search?.trim()) {
    const literal = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ company: literal }, { title: literal }, { location: literal }];
  }
  const order = sort === "company" ? { company: 1, _id: 1 } : sort === "deadline" ? { deadline: -1, _id: -1 } : { updatedAt: -1, _id: -1 };
  const [rows, counts, filtered] = await Promise.all([
    Application.find(filter).sort(order).skip((page - 1) * pageSize).limit(pageSize).lean(),
    applicationCounts(owner),
    Application.countDocuments(filter),
  ]);
  res.json({ rows, ...counts, filtered, page, pageSize });
}));
applicationRoutes.get("/summary", asyncHandler(async (req, res) => {
  res.json(await applicationCounts({ userId: req.user._id }));
}));
applicationRoutes.get("/deadlines", asyncHandler(async (req, res) => {
  const today = day(req.query.today);
  if (!today) throw new ApiError(400, "Provide today as a calendar date");
  const through = new Date(+today + 7 * 86_400_000);
  const owner = { userId: req.user._id };
  const query = (field, stages) => ({
    ...owner, stage: { $in: stages }, [field]: { $type: "date", $lte: through },
  });
  const saved = query("deadline", ["Saved"]);
  const events = query("nextEventOn", applicationStages.filter((stage) => !["Accepted", "Rejected", "Withdrawn"].includes(stage)));
  const summarize = (filter, field) => Application.aggregate([
    { $match: filter },
    { $facet: {
      rows: [{ $sort: { [field]: 1, _id: 1 } }, { $limit: 12 }, { $project: { title: 1, company: 1, [field]: 1 } }],
      totals: [{ $group: { _id: { $lt: ["$" + field, today] }, count: { $sum: 1 } } }],
    } },
  ]);
  const [deadlines, next] = await Promise.all([summarize(saved, "deadline"), summarize(events, "nextEventOn")]);
  res.json({ deadlines: deadlines[0], next: next[0] });
}));
applicationRoutes.post("/", asyncHandler(async (req, res) => {
  const item = await Application.create({ ...applicationFields(req.body, true), userId: req.user._id });
  res.status(201).json(item);
}));
const owned = (req) => ({ _id: objectId(req.params.id), userId: req.user._id });
applicationRoutes.get("/:id", asyncHandler(async (req, res) => {
  const item = await Application.findOne(owned(req)).lean();
  if (!item) throw new ApiError(404, "Application not found");
  res.json(item);
}));
applicationRoutes.patch("/:id", asyncHandler(async (req, res) => {
  const item = await Application.findOneAndUpdate(owned(req), { $set: applicationFields(req.body, false) }, { returnDocument: "after", runValidators: true });
  if (!item) throw new ApiError(404, "Application not found");
  res.json(item);
}));
applicationRoutes.delete("/:id", asyncHandler(async (req, res) => {
  const item = await Application.findOneAndDelete(owned(req));
  if (!item) throw new ApiError(404, "Application not found");
  res.json({ removed: true });
}));

async function upsert(Model, filter, update) {
  try { return await Model.findOneAndUpdate(filter, update, { upsert: true, returnDocument: "after", runValidators: true }); }
  catch (error) {
    if (error.code !== 11000) throw error;
    return Model.findOneAndUpdate(filter, update, { returnDocument: "after", runValidators: true });
  }
}

interviewRoutes.use(protectRoute);
interviewRoutes.get("/catalog", (_req, res) => res.json({ version: catalogVersion, questions: catalog }));
interviewRoutes.get("/progress", asyncHandler(async (req, res) => {
  const rows = await InterviewProgress.find({ userId: req.user._id, questionId: { $in: [...questionIds] } })
    .select("questionId practiced revision notes updatedAt -_id").sort({ updatedAt: -1 }).lean();
  res.json(rows);
}));
interviewRoutes.put("/progress/:id", asyncHandler(async (req, res) => {
  if (!questionIds.has(req.params.id)) throw new ApiError(404, "Question not found");
  const patch = {};
  for (const [key, value] of Object.entries(plainBody(req.body))) {
    if (["practiced", "revision"].includes(key) && typeof value === "boolean") patch[key] = value;
    else if (key === "notes" && typeof value === "string" && value.length <= 1500) patch.notes = value.trim();
    else throw new ApiError(400, "Invalid practice fields");
  }
  if (!Object.keys(patch).length) throw new ApiError(400, "Enter a practice change");
  const row = await upsert(InterviewProgress, { userId: req.user._id, questionId: req.params.id }, { $set: patch });
  res.json({ questionId: row.questionId, practiced: row.practiced, revision: row.revision, notes: row.notes, updatedAt: row.updatedAt });
}));

bookmarkRoutes.use(protectRoute, requireCollaboration);
bookmarkRoutes.get("/", asyncHandler(async (req, res) => {
  const page = queryPage(req.query);
  const rows = await Bookmark.aggregate([
    { $match: { userId: req.user._id } },
    { $sort: { createdAt: -1, _id: -1 } },
    { $lookup: { from: CommunityPost.collection.name, localField: "postId", foreignField: "_id", pipeline: [
      { $match: { moderationHiddenAt: null } },
      { $lookup: { from: User.collection.name, localField: "userId", foreignField: "_id", pipeline: [{ $match: adultAccountFilter() }, { $project: { _id: 1 } }], as: "author" } },
      { $match: { "author.0": { $exists: true } } }, { $project: { _id: 1 } },
    ], as: "visible" } },
    { $match: { "visible.0": { $exists: true } } },
    { $skip: (page - 1) * pageSize },
    { $limit: pageSize + 1 },
    { $project: { postId: 1, _id: 0 } },
  ]);
  res.json({ ids: rows.slice(0, pageSize).map((row) => row.postId), hasMore: rows.length > pageSize });
}));
bookmarkRoutes.put("/:id", asyncHandler(async (req, res) => {
  const postId = objectId(req.params.id);
  if (!await visibleDiscussion(postId)) throw new ApiError(404, "Post not found");
  await upsert(Bookmark, { userId: req.user._id, postId }, { $setOnInsert: { createdAt: new Date() } });
  res.json({ saved: true });
}));
bookmarkRoutes.delete("/:id", asyncHandler(async (req, res) => {
  await Bookmark.deleteOne({ userId: req.user._id, postId: objectId(req.params.id) });
  res.json({ saved: false });
}));
