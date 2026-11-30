import express from "express";
import { assistantOptions, summarizeResume, saveResume } from "../controllers/resume.controller.js";
import { protectRoute } from "../middlewares/auth.middleware.js"; // Auth middleware

import { rateLimit } from "../middlewares/rateLimit.js";

const router = express.Router();

router.get("/assistant", protectRoute, assistantOptions);
router.post("/summarize", protectRoute, rateLimit(16, 60_000, (req) => req.user.id), summarizeResume);
router.post("/save", protectRoute, saveResume);

export default router;
