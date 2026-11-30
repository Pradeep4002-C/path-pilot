import assert from "node:assert/strict";
import test from "node:test";
import { loadConfig } from "../src/lib/config.js";

test("production requires explicit HTTPS browser origins", (t) => {
  const original = { ...process.env };
  t.after(() => { process.env = original; });
  process.env = { ...original, NODE_ENV: "production", JWT_SECRET: "x".repeat(40),
    MONGODB_URI: "mongodb://127.0.0.1/config_test", CLIENT_ORIGINS: "" };
  assert.throws(loadConfig, /HTTPS origins/);
  process.env.CLIENT_ORIGINS = "http://localhost:5173";
  assert.throws(loadConfig, /HTTPS origins/);
  process.env.CLIENT_ORIGINS = "https://pathpilot.example";
  assert.doesNotThrow(loadConfig);
  process.env.NODE_ENV = "test";
  process.env.CLIENT_ORIGINS = "http://127.0.0.1:5176";
  assert.doesNotThrow(loadConfig);
});

test("Atlas SRV configuration requires real credentials, the PathPilot database and verified TLS", (t) => {
  const original = { ...process.env };
  t.after(() => { process.env = original; });
  process.env = { ...original, NODE_ENV: "test", JWT_SECRET: "x".repeat(40), CLIENT_ORIGINS: "http://127.0.0.1:5176" };
  const prefix = "mongodb+srv://fixture:synthetic%21value@preview.example.mongodb.net";

  process.env.MONGODB_URI = prefix + "/?retryWrites=true";
  assert.throws(loadConfig, /database path to \/pathpilot/);
  process.env.MONGODB_URI = prefix + "/test";
  assert.throws(loadConfig, /database path to \/pathpilot/);
  process.env.MONGODB_URI = prefix.replace("synthetic%21value", "%3Cplaceholder%3E") + "/pathpilot";
  assert.throws(loadConfig, /database-user credentials/);
  process.env.MONGODB_URI = prefix.replace("synthetic%21value", "%ZZ") + "/pathpilot";
  assert.throws(loadConfig, /URI encoding/);
  process.env.MONGODB_URI = prefix + "/pathpilot?tlsAllowInvalidCertificates=true";
  assert.throws(loadConfig, /certificate verification/);
  process.env.MONGODB_URI = prefix + "/pathpilot?tls=false";
  assert.throws(loadConfig, /certificate verification/);
  process.env.MONGODB_URI = prefix + "/pathpilot?retryWrites=true&w=majority";
  assert.doesNotThrow(loadConfig);
  process.env.MONGODB_URI = "mongodb://127.0.0.1:27249/pathpilot_ai_preview";
  assert.doesNotThrow(loadConfig);
});
