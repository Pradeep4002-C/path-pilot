import express from "express";
import { summarizeResume, saveResume } from "../controllers/resume.controller.js";
import { protectRoute } from "../middlewares/auth.middleware.js"; // Auth middleware

import { rateLimit } from "../middlewares/rateLimit.js";

const router = express.Router();

// Protected: this proxies the Hugging Face API and must not be usable anonymously
router.post("/summarize", protectRoute, rateLimit(8, 60_000, (req) => req.user.id), summarizeResume);
router.post("/save", protectRoute, saveResume);

export default router;
