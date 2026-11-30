import http from "node:http";
import mongoose from "mongoose";
import { createApp } from "./app.js";
import { loadConfig } from "./lib/config.js";
import { ConnectDB } from "./lib/db.js";
import { initSocket } from "./lib/socket.js";
import { groqConfigured } from "./utils/groqAccess.js";

try {
  const { port, host } = loadConfig();
  if (process.env.GROQ_HOSTED_ENABLED === "true" && !groqConfigured()) {
    console.warn("Hosted writing is disabled by the runtime configuration. Local wording remains available.");
  }
  await ConnectDB();
  const app = createApp();
  const server = http.createServer(app);
  const io = initSocket(server, app);
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, resolve);
  });
  console.log(`PathPilot listening on ${host}:${port}`);
  const shutDown = () => {
    io.close(() => { void mongoose.disconnect(); });
  };
  process.once("SIGINT", shutDown);
  process.once("SIGTERM", shutDown);
} catch (error) {
  const message = error.name === "Error" && !error.code ? error.message : error.code || error.name;
  console.error("PathPilot startup failed:", message);
  await mongoose.disconnect();
  process.exitCode = 1;
}
