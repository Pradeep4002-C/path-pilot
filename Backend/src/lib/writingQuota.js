import WritingQuota from "../models/WritingQuota.model.js";

const day = 86_400_000;
const row = { _id: "groq-production" };
const since = (milliseconds) => ({ $subtract: ["$$NOW", milliseconds] });

export async function reserveWritingAttempt(account, { total, perAccount }) {
  try {
    await WritingQuota.updateOne(row, { $setOnInsert: {
      attempts: [], expiresAt: new Date(Date.now() + day + 3_600_000),
    } }, { upsert: true, maxTimeMS: 3000 });
  } catch (error) {
    if (error.code !== 11000) throw error;
  }

  const recent = { $filter: { input: "$attempts", as: "attempt", cond: { $gt: ["$$attempt.at", since(day)] } } };
  const countMatching = (condition) => ({ $size: { $filter: { input: "$$recent", as: "attempt", cond: condition } } });
  // Check both limits and append in one atomic write. Failed or cancelled
  // provider calls still count because their consumption may be unknown.
  const result = await WritingQuota.updateOne({ ...row, $expr: { $let: { vars: { recent }, in: { $and: [
    { $lt: [{ $size: "$$recent" }, total] },
    { $lt: [countMatching({ $eq: ["$$attempt.account", account] }), perAccount] },
    { $lt: [countMatching({ $gt: ["$$attempt.at", since(60_000)] }), 4] },
  ] } } } }, [{ $set: {
    attempts: { $concatArrays: [recent, [{ account, at: "$$NOW" }]] },
    expiresAt: { $add: ["$$NOW", day + 3_600_000] },
  } }], { updatePipeline: true, maxTimeMS: 3000 });
  return result.modifiedCount === 1;
}
