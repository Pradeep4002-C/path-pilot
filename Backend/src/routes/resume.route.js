import express from "express";
import { summarizeResume, saveResume } from "../controllers/resume.controller.js";
import { protectRoute } from "../middlewares/auth.middleware.js"; // Auth middleware

const router = express.Router();

// Protected: this proxies the Hugging Face API and must not be usable anonymously
router.post("/summarize", protectRoute, summarizeResume);
router.post("/save", protectRoute, saveResume);

export default router;
