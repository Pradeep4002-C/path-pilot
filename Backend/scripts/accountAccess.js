import mongoose from "mongoose";
import { loadConfig } from "../src/lib/config.js";
import User from "../src/models/User.model.js";
import GuardianConsent from "../src/models/GuardianConsent.model.js";
import { hideDiscussion, issueGuardianInvitation, revokeGuardianConsent, suspendAccount, transitionToAdult } from "../src/lib/operatorAccess.js";

const [action, target, reference, method, confirmation] = process.argv.slice(2);
const objectId = /^[a-f0-9]{24}$/i;
const issue = action === "invite" && confirmation === "--verified-guardian";
const promote = action === "adult-transition" && objectId.test(target ?? "") && method === "--verified-adult";
const exactRecord = ["revoke-consent", "suspend", "restore", "hide-discussion", "restore-discussion"].includes(action) && objectId.test(target ?? "") && reference === "--confirmed";
if (!issue && !promote && !exactRecord) {
  console.error("Usage: npm run account-access -- invite <student-email> <private-case-reference> <reliable-details|authorised-token> --verified-guardian");
  console.error("       npm run account-access -- adult-transition <account-id> <private-case-reference> --verified-adult");
  console.error("       npm run account-access -- revoke-consent|suspend|restore|hide-discussion|restore-discussion <exact-id> --confirmed");
  process.exitCode = 1;
} else {
  try {
    loadConfig();
    await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
    await Promise.all([User.init(), GuardianConsent.init()]);
    if (issue) {
      const { accountId, invitation } = await issueGuardianInvitation(target, reference, method);
      console.log("Share this one-time invitation privately with the verified guardian. It expires in 72 hours.");
      console.log(`Reserved account: ${accountId}\nInvitation: ${invitation}`);
    } else if (promote) await transitionToAdult(target, reference);
    else if (action === "revoke-consent") await revokeGuardianConsent(target);
    else if (["suspend", "restore"].includes(action)) await suspendAccount(target, action === "suspend");
    else await hideDiscussion(target, action === "hide-discussion");
    if (!issue) console.log("Access change recorded for the exact requested record.");
  } catch {
    console.error("The requested access operation could not be completed. Check the exact record and configuration before retrying.");
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}
