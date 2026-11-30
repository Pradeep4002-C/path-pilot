import mongoose from "mongoose";
import { loadConfig } from "../src/lib/config.js";
import User from "../src/models/User.model.js";

const [action, ...providedIds] = process.argv.slice(2);
const accountIds = [...new Set(providedIds.map(id => id.toLowerCase()))];
const validInput = (action === "approve" || action === "revoke") &&
  accountIds.length > 0 && accountIds.every(id => /^[a-f0-9]{24}$/u.test(id));

if (!validInput) {
  console.error("Usage: npm run writing-access -- approve|revoke <account-id> [additional-account-id...]");
  process.exitCode = 1;
} else {
  try {
    loadConfig();
    if (process.env.NODE_ENV === "production") {
      console.error("Hosted writing approval is available only for a private preview.");
      process.exitCode = 1;
    } else {
      await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
      const filter = { _id: { $in: accountIds } };
      const existing = await User.countDocuments(filter);
      if (existing !== accountIds.length) {
        console.error("One or more account IDs were not found. No approvals were changed.");
        process.exitCode = 1;
      } else {
        const state = action === "approve" ? "approved" : "revoked";
        const result = await User.updateMany(filter, { $set: { hostedWritingAccess: state } });
        console.log(`Hosted writing ${state} for ${result.matchedCount} account(s).`);
        if (result.matchedCount !== accountIds.length) process.exitCode = 1;
      }
    }
  } catch {
    console.error("Writing access could not be updated. Check the backend configuration and database connection.");
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}
