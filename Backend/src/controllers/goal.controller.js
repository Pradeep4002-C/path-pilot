import mongoose from "mongoose";
import Goal from "../models/goal.model.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";

function ownerFilter(req) {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) throw new ApiError(400, "Invalid goal ID");
  return { _id: req.params.id, userId: req.user._id };
}

function dateOnly(value) {
  if (value === null || value === "") return null;
  const day = typeof value === "string" && /^\d{4}-\d{2}-\d{2}(?:T00:00:00\.000Z)?$/.test(value)
    ? value.slice(0, 10) : "";
  const date = new Date(day + "T00:00:00.000Z");
  if (!day || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== day) {
    throw new ApiError(400, "Enter a valid target date");
  }
  return date;
}

function goalFields(body) {
  const { text, category, priority, targetDate, progress, status } = body ?? {};
  const fields = {};
  if (text !== undefined) {
    if (typeof text !== "string" || !text.trim() || text.length > 500) throw new ApiError(400, "Enter a goal description up to 500 characters");
    fields.text = text.trim();
  }
  if (category !== undefined) {
    if (typeof category !== "string") throw new ApiError(400, "Invalid goal category");
    fields.category = category;
  }
  if (priority !== undefined) {
    if (typeof priority !== "string") throw new ApiError(400, "Invalid goal priority");
    fields.priority = priority;
  }
  if (targetDate !== undefined) fields.targetDate = dateOnly(targetDate);
  if (progress !== undefined) {
    if (!progress || typeof progress !== "object" || Array.isArray(progress)) throw new ApiError(400, "Invalid goal progress");
    const { current, target, unit } = progress;
    fields.progress = { current, target, unit };
  }
  if (status !== undefined) {
    if (!["Not Started", "In Progress", "Completed", "Archived"].includes(status)) throw new ApiError(400, "Invalid goal status");
    fields.status = status;
  }
  return fields;
}

function transition(goal, fields) {
  const { progress, status, ...details } = fields;
  const previous = goal.progress;
  const nextProgress = {
    current: progress?.current ?? previous?.current ?? 0,
    target: progress?.target ?? previous?.target,
    unit: progress?.unit ?? previous?.unit,
  };
  const { target, unit } = nextProgress;
  if (!Number.isFinite(target) || target <= 0 || typeof unit !== "string" || !unit.trim() || unit.length > 40) {
    throw new ApiError(400, "Enter a positive target and a valid unit");
  }
  if (status === "Completed") nextProgress.current = target;
  if (status === "Not Started") nextProgress.current = 0;
  const current = nextProgress.current;
  if (!Number.isFinite(current) || current < 0 || current > target) throw new ApiError(400, "Progress must be between zero and the target");
  const completed = current === target;
  if (status === "In Progress" && completed) throw new ApiError(400, "Lower progress below the target to reopen this goal");
  const keepStarted = status === undefined && goal.status === "In Progress" && previous?.current === current;
  const nextStatus = (status ?? goal.status) === "Archived"
    ? "Archived" : completed ? "Completed" : current > 0 || status === "In Progress" || keepStarted ? "In Progress" : "Not Started";
  return {
    ...details,
    progress: { ...nextProgress, unit: unit.trim() },
    status: nextStatus,
    completed,
    completedAt: completed ? goal.completedAt ?? new Date() : null,
  };
}

export const getGoals = asyncHandler(async (req, res) => {
  res.json(await Goal.find({ userId: req.user._id }).sort({ createdAt: -1 }));
});

export const addGoal = asyncHandler(async (req, res) => {
  const goal = await Goal.create({ ...transition({}, goalFields(req.body)), userId: req.user._id });
  res.status(201).json(goal);
});

async function update(req, res, fields) {
  const filter = ownerFilter(req);
  for (let attempt = 0; attempt < 3; attempt++) {
    const goal = await Goal.findOne(filter);
    if (!goal) throw new ApiError(404, "Goal not found");
    const updated = await Goal.findOneAndUpdate(
      { ...filter, __v: goal.__v ?? 0 },
      { $set: transition(goal, fields), $inc: { __v: 1 } },
      { returnDocument: "after", runValidators: true }
    );
    if (updated) return res.json(updated);
  }
  throw new ApiError(409, "The goal was updated elsewhere. Refresh and try again.");
}

export const updateGoal = asyncHandler((req, res) => update(req, res, goalFields(req.body)));

export const updateGoalProgress = asyncHandler((req, res) => {
  const { current } = req.body ?? {};
  if (!Number.isFinite(current)) throw new ApiError(400, "Enter valid progress");
  return update(req, res, { progress: { current } });
});

export const deleteGoal = asyncHandler(async (req, res) => {
  if (!await Goal.findOneAndDelete(ownerFilter(req))) throw new ApiError(404, "Goal not found");
  res.json({ message: "Goal deleted successfully" });
});
