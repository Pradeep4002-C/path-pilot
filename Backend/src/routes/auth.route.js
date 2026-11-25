import express from "express";
import { checkAuth, login, logout, signup, updateProfile } from "../controllers/auth.controller.js";
import { protectRoute } from "../middlewares/auth.middleware.js";
import { rateLimit } from "../middlewares/rateLimit.js";

const router = express.Router();
const minute = 60 * 1000;

router.post("/signup", rateLimit(20, minute), signup);
router.post("/login", rateLimit(30, minute), login);
router.post("/logout", logout);
router.get("/check", protectRoute, checkAuth);
router.put("/update-profile", protectRoute, rateLimit(6, minute, (req) => req.user.id), updateProfile);

export default router;
