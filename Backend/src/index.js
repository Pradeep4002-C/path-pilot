import http from "node:http";
import mongoose from "mongoose";
import { createApp } from "./app.js";
import { ConfigurationError, loadConfig } from "./lib/config.js";
import { ConnectDB } from "./lib/db.js";
import { initSocket } from "./lib/socket.js";
import { groqConfigured } from "./utils/groqAccess.js";

try {
  const config = loadConfig();
  const { port, host, apiProxyKey } = config;
  if (process.env.GROQ_HOSTED_ENABLED === "true" && !groqConfigured()) {
    console.warn("Hosted writing is disabled by the runtime configuration. Local wording remains available.");
  }
  await ConnectDB({ attempts: 3 });
  const app = createApp(config);
  const server = http.createServer(app);
  const io = initSocket(server, app, { requireTicket: Boolean(apiProxyKey) });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, resolve);
  });
  console.log(`PathPilot listening on ${host}:${port}`);
  let shuttingDown = false;
  const shutDown = async () => {
    if (shuttingDown) return;
    shuttingDown = true;
    const deadline = setTimeout(() => process.exit(1), 8000);
    deadline.unref();
    try {
      await io.close();
      await mongoose.disconnect();
    } catch {
      console.error("PathPilot shutdown failed.");
      process.exitCode = 1;
    } finally {
      clearTimeout(deadline);
    }
  };
  process.once("SIGINT", shutDown);
  process.once("SIGTERM", shutDown);
} catch (error) {
  const message = error instanceof ConfigurationError ? error.message : error.code || error.name;
  console.error("PathPilot startup failed:", message);
  await mongoose.disconnect();
  process.exitCode = 1;
}
