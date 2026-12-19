import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import mongoose from "mongoose";
import { timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";
import { getAllowedOrigins } from "./lib/config.js";
import errorHandler from "./middlewares/error.middleware.js";
import authRoutes from "./routes/auth.route.js";
import goalRoutes from "./routes/goal.route.js";
import communityRoutes from "./routes/community.route.js";
import resumeRoutes from "./routes/resume.route.js";
import { applicationRoutes, bookmarkRoutes, interviewRoutes } from "./routes/preparation.route.js";

export function createApp({ trustProxyHops = 0, apiProxyKey = "", trustVercelClientIp = false } = {}) {
  const app = express();
  const origins = getAllowedOrigins();
  const proxyKey = Buffer.from(apiProxyKey);
  let readinessProbe;
  app.disable("x-powered-by");
  if (trustProxyHops) app.set("trust proxy", trustProxyHops);
  const readiness = async (req, res) => {
    if (!readinessProbe && mongoose.connection.readyState === 1) {
      readinessProbe = mongoose.connection.db.command({ ping: 1 }, { timeoutMS: 1500 })
        .then(() => true, () => false)
        .finally(() => { readinessProbe = undefined; });
    }
    const ready = Boolean(await readinessProbe) && mongoose.connection.readyState === 1;
    res.set("Cache-Control", "no-store").status(ready ? 200 : 503)
      .json({ status: ready ? "ready" : "unavailable" });
  };
  app.get("/live", (req, res) => res.set("Cache-Control", "no-store").json({ status: "alive" }));
  app.get(["/health", "/ready"], readiness);
  app.use("/api", (req, res, next) => {
    res.set("Cache-Control", "no-store");
    res.set("X-Content-Type-Options", "nosniff");
    if (proxyKey.length) {
      const receivedKey = Buffer.from(req.get("X-PathPilot-Proxy-Key") || "");
      if (receivedKey.length !== proxyKey.length || !timingSafeEqual(receivedKey, proxyKey)) {
        return res.status(404).json({ message: "Endpoint not found" });
      }
      req.pathPilotProxyVerified = true;
      const clientIp = req.get("X-Vercel-Forwarded-For");
      if (trustVercelClientIp && isIP(clientIp)) req.pathPilotClientIp = clientIp;
    }
    next();
  });
  app.use(cors({ origin: origins, credentials: true }));
  app.use((req, res, next) => {
    if (!["GET", "HEAD", "OPTIONS"].includes(req.method) &&
        (proxyKey.length || req.headers.origin) && !origins.includes(req.headers.origin)) {
      return res.status(403).json({ message: "Origin not allowed" });
    }
    next();
  });
  const smallBody = express.json({ limit: "128kb", inflate: false });
  const avatarBody = express.json({ limit: "3mb", inflate: false });
  const formBody = express.urlencoded({ limit: "128kb", extended: false, inflate: false });
  app.use((req, res, next) =>
    (req.path.toLowerCase().replace(/\/$/, "") === "/api/auth/update-profile" ? avatarBody : smallBody)(req, res, next));
  app.use(formBody);
  app.use(cookieParser());
  app.use("/api/auth", authRoutes);
  app.use("/api/goal", goalRoutes);
  app.use("/api/community", communityRoutes);
  app.use("/api/resume", resumeRoutes);
  app.use("/api/applications", applicationRoutes);
  app.use("/api/interviews", interviewRoutes);
  app.use("/api/bookmarks", bookmarkRoutes);
  app.use((req, res) => res.status(404).json({ message: "Endpoint not found" }));
  app.use(errorHandler);
  return app;
}
