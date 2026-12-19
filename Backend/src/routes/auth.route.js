import express from "express";
import { checkAuth, checkGuardianInvitation, confirmEligibility, eligibilityOptions, login, logout, signup, updateProfile } from "../controllers/auth.controller.js";
import { authenticateRoute, protectRoute, requireAvatar, requireCollaboration } from "../middlewares/auth.middleware.js";
import { rateLimit } from "../middlewares/rateLimit.js";
import { issueSocketTicket } from "../lib/authSession.js";

const router = express.Router();
const minute = 60 * 1000;

router.post("/signup", rateLimit(20, minute), signup);
router.post("/login", rateLimit(30, minute), login);
router.post("/logout", logout);
router.get("/eligibility", eligibilityOptions);
router.post("/guardian-invitation/check", rateLimit(12, minute), checkGuardianInvitation);
router.get("/check", authenticateRoute, checkAuth);
router.post("/eligibility", authenticateRoute, rateLimit(6, minute, (req) => req.user.id), confirmEligibility);
router.post("/socket-ticket", protectRoute, requireCollaboration, rateLimit(15, minute, (req) => req.user.id), (req, res) => {
  res.json({ ticket: issueSocketTicket(req.authSession) });
});
router.put("/update-profile", protectRoute, requireAvatar, rateLimit(6, minute, (req) => req.user.id), updateProfile);

export default router;
