import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { createServer } from "node:http";
import { createServer as reservePort } from "node:net";
import { createRequire } from "node:module";
import { randomBytes, randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import { v2 as cloudinary } from "cloudinary";
import { createApp } from "../src/app.js";
import { ConnectDB } from "../src/lib/db.js";
import { initSocket } from "../src/lib/socket.js";
import { groqModel } from "../src/utils/groqAccess.js";
import User from "../src/models/User.model.js";
import AuthSession from "../src/models/AuthSession.model.js";
import WritingQuota from "../src/models/WritingQuota.model.js";
import { reserveWritingAttempt } from "../src/lib/writingQuota.js";
import GuardianConsent from "../src/models/GuardianConsent.model.js";
import CommunityPost from "../src/models/community.model.js";
import { policyVersion } from "../src/lib/accountEligibility.js";
import { hideDiscussion, issueGuardianInvitation, revokeGuardianConsent, transitionToAdult, suspendAccount } from "../src/lib/operatorAccess.js";

const requireFrontend = createRequire(new URL("../../Frontend/package.json", import.meta.url));
const { io: connectSocket } = requireFrontend("socket.io-client");
const host = "127.0.0.1";
let root, directory, mongo, server, io, api;
let owner, member, visitor;
let avatarFails = false;
let avatarHasInvalidUrl = false;
let avatarAssetFolder;
const originalFetch = globalThis.fetch;
const originalUpload = cloudinary.uploader.upload;
const originalDestroy = cloudinary.uploader.destroy;
const unpublished = [];
const mockPhoto = (publicId) => ({ public_id: publicId, secure_url: `https://res.cloudinary.com/test/image/upload/v123/${publicId}.png` });
const sample = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR42mNgAAIAAAUAAYUNY6AAAAAASUVORK5CYII=";

async function freePort() {
  const server = reservePort();
  server.listen(0, host);
  await once(server, "listening");
  const { port } = server.address();
  await new Promise((resolve) => server.close(resolve));
  return port;
}

async function request(method, route, status, options = {}) {
  const { body, cookie, headers = {}, base = api } = options;
  const res = await originalFetch(base + route, {
    method,
    headers: { ...(cookie ? { Cookie: cookie } : {}), ...(body ? { "Content-Type": "application/json" } : {}), ...headers },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(5000),
  });
  const data = await res.json();
  assert.equal(res.status, status, `${method} ${route}: ${JSON.stringify(data)}`);
  const issued = res.headers.get("set-cookie");
  return { data, issued, retryAfter: res.headers.get("retry-after"), cookie: issued?.split(";")[0] };
}

const decodeSession = ({ cookie }) => jwt.decode(cookie.slice("jwt=".length));
const sessionFixture = (claims, options = {}, secret = process.env.JWT_SECRET) =>
  jwt.sign(claims, secret, { algorithm: "HS256", ...options });

const backendStartupTimeout = 30_000;

async function startBackend(port) {
  const base = `http://${host}:${port}`;
  const deadline = AbortSignal.timeout(backendStartupTimeout);
  const lifecycle = new AbortController();
  const child = spawn(process.execPath, ["src/index.js"], {
    cwd: new URL("../", import.meta.url), env: { ...process.env, HOST: host, PORT: String(port) },
    stdio: ["ignore", "ignore", "pipe"], windowsHide: true,
  });
  let stderrTail = "";
  child.stderr.setEncoding("utf8").on("data", (chunk) => {
    stderrTail = (stderrTail + chunk).slice(-4096);
  });
  child.once("error", (error) => {
    const code = /^(?:EACCES|ENOENT|EPERM|EAGAIN)$/.test(error.code) ? ` (${error.code})` : "";
    lifecycle.abort(new Error(`Could not launch the isolated backend${code}`));
  });
  child.once("exit", (code, signal) => {
    const category = stderrTail.match(/\b(EADDRINUSE|EACCES|MongoServerSelectionError|MongoNetworkError|ERR_MODULE_NOT_FOUND)\b/)?.[1];
    const detail = category ? `, ${category}` : "";
    lifecycle.abort(new Error(`Isolated backend exited before readiness (${signal || `exit code ${code}`}${detail})`));
  });
  const stop = async () => {
    if (!child.pid || child.exitCode !== null || child.signalCode !== null) return;
    const exited = once(child, "exit");
    child.kill();
    await exited;
  };
  const startup = AbortSignal.any([deadline, lifecycle.signal]);
  try {
    for (;;) {
      startup.throwIfAborted();
      const probe = AbortSignal.any([startup, AbortSignal.timeout(1000)]);
      const ready = await originalFetch(base + "/health", { signal: probe })
        .then(async (response) => response.status === 200 && (await response.json()).status === "ready")
        .catch(() => false);
      startup.throwIfAborted();
      if (ready) return { base, stop };
      await delay(100, undefined, { signal: startup });
    }
  } catch (error) {
    await stop();
    if (startup.reason === deadline.reason && deadline.aborted) {
      throw new Error(`Isolated backend did not become ready within ${backendStartupTimeout / 1000} seconds`);
    }
    if (startup.aborted) throw startup.reason;
    throw error;
  }
}

const credentials = (name) => ({
  email: `${name}@example.invalid`,
  fullName: `Synthetic ${name}`,
  password: "pathpilot-regression-password",
  ageBand: "adult", acceptedPolicies: true, policyVersion,
});

const hostedOrigin = "http://127.0.0.1:5176";
function hostedEnvironment(overrides = {}) {
  const config = {
    HOST: "127.0.0.1", CLIENT_ORIGINS: hostedOrigin, GROQ_HOSTED_ENABLED: "true",
    GROQ_API_KEY: "synthetic-key", GROQ_MODEL: groqModel,
    ...overrides,
  };
  const previous = Object.keys(config).map((key) => [key, process.env[key]]);
  Object.assign(process.env, config);
  return () => {
    for (const [key, value] of previous) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  };
}

before(async () => {
  root = await realpath(tmpdir());
  directory = await mkdtemp(join(root, "pathpilot-test-"));
  const port = await freePort();
  Object.assign(process.env, {
    NODE_ENV: "test", YOUTH_ACCOUNTS_ENABLED: "false", ADULT_COLLABORATION_ENABLED: "true", ADULT_AVATARS_ENABLED: "true", JWT_SECRET: randomBytes(32).toString("hex"),
    MONGODB_URI: `mongodb://${host}:${port}/pathpilot_test`,
    CLOUDINARY_CLOUD_NAME: "test", CLOUDINARY_API_KEY: "test", CLOUDINARY_API_SECRET: "test",
    GROQ_API_KEY: "",
    CLIENT_ORIGINS: "http://localhost:5173," + hostedOrigin,
  });
  mongo = spawn(process.env.MONGOD_BINARY || "mongod", [
    "--bind_ip", host, "--port", String(port), "--dbpath", directory, "--logpath", join(directory, "mongod.log"),
    "--setParameter", "ttlMonitorEnabled=false",
  ], { stdio: "ignore", windowsHide: true });
  await once(mongo, "spawn");
  // A spawned mongod can still be initializing its storage engine.
  const startupDeadline = Date.now() + 60_000;
  for (;;) {
    try {
      await ConnectDB();
      break;
    } catch (error) {
      if (mongo.exitCode !== null || Date.now() >= startupDeadline ||
          error.name !== "MongooseServerSelectionError") throw error;
      await delay(250);
    }
  }
  cloudinary.uploader.upload = async (_data, { public_id, asset_folder }) => {
    avatarAssetFolder = asset_folder;
    if (avatarFails) throw new Error("Synthetic provider failure");
    if (avatarHasInvalidUrl) return { secure_url: "http://example.invalid/avatar.png" };
    return mockPhoto(public_id);
  };
  cloudinary.uploader.destroy = async (id) => { unpublished.push(id); return { result: "ok" }; };
  globalThis.fetch = async () => { throw new Error("Unexpected outbound request"); };
  const app = createApp();
  server = createServer(app);
  io = initSocket(server, app);
  server.listen(0, host);
  await once(server, "listening");
  api = `http://${host}:${server.address().port}`;
}, { timeout: 90_000 });

after(async () => {
  globalThis.fetch = originalFetch;
  cloudinary.uploader.upload = originalUpload;
  cloudinary.uploader.destroy = originalDestroy;
  if (io) await new Promise((resolve) => io.close(resolve));
  await mongoose.disconnect();
  if (mongo?.pid && mongo.exitCode === null && mongo.signalCode === null) {
    const exited = once(mongo, "exit");
    mongo.kill();
    await exited;
  }
  if (directory) {
    const resolved = await realpath(directory);
    if (dirname(resolved) === root && basename(resolved).startsWith("pathpilot-test-")) {
      await rm(resolved, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    }
  }
});

describe("PathPilot loopback regression", () => {
  test("readiness, normalized registration, duplicate races, legacy bcrypt, login and session restoration", async () => {
    await request("GET", "/health", 200);
    assert.deepEqual((await request("GET", "/live", 200)).data, { status: "alive" });
    assert.deepEqual((await request("GET", "/ready", 200)).data, { status: "ready" });
    const database = mongoose.connection.db;
    const command = database.command;
    database.command = (operation, ...options) => operation.ping
      ? Promise.reject(new Error("Synthetic ping failure"))
      : command.call(database, operation, ...options);
    try {
      assert.deepEqual((await request("GET", "/ready", 503)).data, { status: "unavailable" });
      await request("GET", "/live", 200);
    } finally {
      database.command = command;
    }
    await request("GET", "/api/auth/check", 401);
    await request("POST", "/api/auth/signup", 400, { body: { ...credentials("invalid"), email: "invalid" } });
    owner = await request("POST", "/api/auth/signup", 201, {
      body: { ...credentials("Owner"), email: " Owner@EXAMPLE.INVALID " },
    });
    assert.equal(owner.data.email, "owner@example.invalid");
    assert.ok(Number.isFinite(Date.parse(owner.data.createdAt)));
    assert.ok(/HttpOnly/i.test(owner.issued));
    assert.ok(/SameSite=Strict/i.test(owner.issued));
    assert.equal(owner.data.password, undefined);
    member = await request("POST", "/api/auth/signup", 201, { body: credentials("member") });
    visitor = await request("POST", "/api/auth/signup", 201, { body: credentials("visitor") });
    await request("POST", "/api/auth/login", 400, { body: { ...credentials("owner"), password: "incorrect" } });
    owner = await request("POST", "/api/auth/login", 200, { body: credentials("OWNER") });
    await request("GET", "/api/auth/check", 200, owner);
    const attempts = await Promise.all([1, 2].map(() => originalFetch(api + "/api/auth/signup", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(credentials("race")),
    })));
    assert.deepEqual(attempts.map((response) => response.status).sort(), [201, 400]);
    assert.equal(attempts.filter((response) => response.headers.get("set-cookie")).length, 1);
    // Known bcrypt hash for the fixture password "test". The account stands in for a pre-existing user.
    await User.create({ email: "Legacy@Example.Invalid", fullName: "Legacy", password: legacyHash });
    const legacy = await request("POST", "/api/auth/login", 200, { body: { email: "legacy@example.invalid", password: "test" } });
    assert.equal(legacy.data.eligibility.workspace, false);
    await request("GET", "/api/goal/fetchgoals", 403, legacy);
    const accepted = await request("POST", "/api/auth/eligibility", 200, { ...legacy, body: { ageBand: "adult", acceptedPolicies: true, policyVersion } });
    assert.equal(accepted.data.eligibility.workspace, true);
    assert.equal(accepted.data.fullName, "Legacy");
    await request("GET", "/api/goal/fetchgoals", 200, legacy);
  });

  test("age eligibility, guardian enrollment, adult-only features and withdrawal", { timeout: 20000 }, async () => {
    const proxyKey = randomBytes(32).toString("base64url");
    const eligibilityApp = createApp({ apiProxyKey: proxyKey, trustVercelClientIp: true });
    const fixtureServer = createServer(eligibilityApp);
    const fixtureIo = initSocket(fixtureServer, eligibilityApp);
    fixtureServer.listen(0, host);
    await once(fixtureServer, "listening");
    const base = "http://" + host + ":" + fixtureServer.address().port;
    const body = { ...credentials("guardian-teen"), ageBand: "teen" };
    const fixtureRequest = (method, route, status, options = {}) => request(method, route, status, { ...options, base, headers: {
      Origin: hostedOrigin, "X-PathPilot-Proxy-Key": proxyKey, "X-Vercel-Forwarded-For": "192.0.2.111", ...options.headers,
    } });
    try {
      assert.equal((await fixtureRequest("GET", "/api/auth/eligibility", 200, { base })).data.youthEnrollmentOpen, false);
      await fixtureRequest("POST", "/api/auth/signup", 403, { base, body: { ...body, ageBand: "under13" } });
      await fixtureRequest("POST", "/api/auth/signup", 400, { base, body: { ...credentials("no-policy"), acceptedPolicies: false } });
      await fixtureRequest("POST", "/api/auth/signup", 403, { base, body });
      assert.equal(await User.exists({ email: body.email }), null);
      const { accountId, invitation } = await issueGuardianInvitation(body.email, "synthetic-case", "authorised-token");
      assert.equal(await User.exists({ _id: accountId }), null);
      const grant = await GuardianConsent.findById(accountId).select("+invitationHash");
      assert.notEqual(grant.invitationHash, invitation);
      process.env.YOUTH_ACCOUNTS_ENABLED = "true";
      await fixtureRequest("POST", "/api/auth/guardian-invitation/check", 403, { base, body: { invitation: randomBytes(32).toString("base64url") } });
      await fixtureRequest("POST", "/api/auth/guardian-invitation/check", 200, { base, body: { invitation } });
      await fixtureRequest("POST", "/api/auth/signup", 403, { base, body: { ...body, ageBand: "adult" } });
      await fixtureRequest("POST", "/api/auth/signup", 403, { base, body: { ...body, email: "wrong@example.invalid", guardianInvitation: invitation } });
      const account = await fixtureRequest("POST", "/api/auth/signup", 201, { base, body: { ...body, guardianInvitation: invitation } });
      assert.equal(account.data._id, accountId);
      assert.equal(account.data.eligibility.ageBand, "teen");
      assert.equal(account.data.eligibility.workspace, true);
      assert.equal(account.data.eligibility.collaboration, false);
      assert.equal(account.data.eligibility.avatar, false);
      assert.equal(account.data.invitationHash, undefined);
      const teenager = { base, cookie: account.cookie };
      await fixtureRequest("POST", "/api/auth/signup", 400, { base, body: { ...body, guardianInvitation: invitation } });
      await fixtureRequest("GET", "/api/goal/fetchgoals", 200, teenager);
      await fixtureRequest("GET", "/api/applications/summary", 200, teenager);
      await fixtureRequest("GET", "/api/interviews/catalog", 200, teenager);
      assert.equal((await fixtureRequest("GET", "/api/resume/assistant", 200, teenager)).data.provider, "local");
      await fixtureRequest("GET", "/api/community/fetch", 403, teenager);
      await fixtureRequest("GET", "/api/bookmarks", 403, teenager);
      await fixtureRequest("POST", "/api/auth/socket-ticket", 403, teenager);
      await fixtureRequest("PUT", "/api/auth/update-profile", 403, { ...teenager, body: { profilePic: sample } });
      await fixtureRequest("POST", "/api/resume/save", 403, { ...teenager, body: { resumeText: "Synthetic resume" } });
      const socket = connectSocket(base, { autoConnect: false, reconnection: false, extraHeaders: { Cookie: account.cookie } });
      try {
        const rejected = once(socket, "connect_error", { signal: AbortSignal.timeout(4000) });
        socket.connect();
        assert.equal((await rejected)[0].message, "UNAUTHORIZED");
      } finally { socket.disconnect(); }
      await revokeGuardianConsent(accountId);
      await fixtureRequest("GET", "/api/auth/check", 401, teenager);
      const withdrawn = await fixtureRequest("POST", "/api/auth/login", 200, { base, body });
      assert.equal(withdrawn.data.eligibility.workspace, false);
      await fixtureRequest("GET", "/api/goal/fetchgoals", 403, { base, cookie: withdrawn.cookie });
      await fixtureRequest("POST", "/api/auth/eligibility", 403, { base, cookie: withdrawn.cookie, body: { ageBand: "adult", acceptedPolicies: true, policyVersion } });
      await transitionToAdult(accountId, "synthetic-adult-case");
      const transitioned = await fixtureRequest("POST", "/api/auth/login", 200, { base, body });
      assert.equal(transitioned.data.eligibility.workspace, false);
      const adult = await fixtureRequest("POST", "/api/auth/eligibility", 200, { base, cookie: transitioned.cookie, body: { ageBand: "adult", acceptedPolicies: true, policyVersion } });
      assert.equal(adult.data.eligibility.collaboration, true);
      const session = { base, cookie: transitioned.cookie };
      const post = await fixtureRequest("POST", "/api/community/create", 201, { ...session, body: { title: "Synthetic discussion", content: "A verified adult moderation fixture", category: "General" } });
      await hideDiscussion(post.data._id, true);
      assert.ok(!(await fixtureRequest("GET", "/api/community/fetch", 200, session)).data.some((item) => item._id === post.data._id));
      await fixtureRequest("PUT", "/api/bookmarks/" + post.data._id, 404, session);
      await hideDiscussion(post.data._id, false);
      await fixtureRequest("PUT", "/api/bookmarks/" + post.data._id, 200, session);
      await suspendAccount(accountId, true);
      await fixtureRequest("GET", "/api/auth/check", 401, session);
      assert.ok(await User.exists({ _id: accountId }));
    } finally {
      process.env.YOUTH_ACCOUNTS_ENABLED = "false";
      await new Promise((resolve) => fixtureIo.close(resolve));
    }
  });

  // Allow two readiness windows plus the session and replay requests.
  test("login creates an expiring session and durable logout only revokes the current device", { timeout: 90000 }, async () => {
    const port = await freePort();
    let backend = await startBackend(port);
    try {
      const body = credentials("separate-devices");
      const first = await request("POST", "/api/auth/signup", 201, { body, base: backend.base });
      const second = await request("POST", "/api/auth/login", 200, { body, base: backend.base });
      const unrelated = await request("POST", "/api/auth/signup", 201, {
        body: credentials("separate-devices-unrelated"), base: backend.base,
      });
      const firstClaims = decodeSession(first);
      const secondClaims = decodeSession(second);
      assert.ok(firstClaims.sid !== secondClaims.sid);
      const record = await AuthSession.findById(secondClaims.sid).lean();
      assert.equal(record.userId.toString(), second.data._id);
      assert.equal(record.expiresAt.getTime(), secondClaims.exp * 1000);
      const ttl = (await AuthSession.collection.indexes()).find((index) => index.key.expiresAt === 1);
      assert.equal(ttl.expireAfterSeconds, 0);
      await request("GET", "/api/auth/check", 200, { ...first, base: backend.base });
      const staleAccount = { "X-PathPilot-Account": unrelated.data._id };
      await request("POST", "/api/auth/logout", 409, { ...first, base: backend.base, headers: staleAccount });
      await request("GET", "/api/auth/check", 200, { ...first, base: backend.base });
      const logout = await request("POST", "/api/auth/logout", 200, {
        ...first, base: backend.base, body: { userId: second.data._id, sid: secondClaims.sid },
      });
      assert.ok(/^jwt=;.*HttpOnly.*SameSite=Strict/i.test(logout.issued));
      assert.ok((await AuthSession.findById(firstClaims.sid)).revokedAt instanceof Date);
      await request("POST", "/api/auth/logout", 200, { ...first, base: backend.base });
      await request("POST", "/api/auth/logout", 200, { base: backend.base });
      await request("GET", "/api/auth/check", 401, { ...first, base: backend.base });
      await backend.stop();
      backend = await startBackend(port);
      await request("GET", "/api/auth/check", 401, { ...first, base: backend.base });
      const bearer = { Authorization: `Bearer ${second.cookie.slice("jwt=".length)}` };
      await request("GET", "/api/auth/check", 200, { base: backend.base, headers: bearer });
      await request("POST", "/api/auth/logout", 200, { base: backend.base, headers: bearer });
      await request("GET", "/api/auth/check", 401, { base: backend.base, headers: bearer });
    } finally {
      await backend.stop();
    }
  });

  test("invalid JWT claims, missing or expired sessions, and deleted accounts fail closed", async () => {
    const body = credentials("session-validation");
    const subject = await request("POST", "/api/auth/signup", 201, { body });
    const { userId, sid } = decodeSession(subject);
    const claims = { userId, sid };
    const options = { expiresIn: 60 };
    for (const token of [
      sessionFixture(claims, { expiresIn: -1 }),
      sessionFixture(claims, options, randomBytes(32)),
      sessionFixture(claims, { ...options, algorithm: "HS384" }),
      sessionFixture(claims),
      sessionFixture({ userId }, options),
      sessionFixture({ ...claims, sid: "invalid" }, options),
      sessionFixture({ ...claims, sid: randomUUID() }, options),
      sessionFixture({ ...claims, userId: visitor.data._id }, options),
    ]) {
      await request("GET", "/api/auth/check", 401, { cookie: `jwt=${token}` });
    }
    const wrongOwner = sessionFixture({ ...claims, userId: visitor.data._id }, options);
    await request("POST", "/api/auth/logout", 200, { cookie: `jwt=${wrongOwner}` });
    await request("GET", "/api/auth/check", 200, subject);
    await AuthSession.updateOne({ _id: sid }, { expiresAt: new Date(0) });
    await request("GET", "/api/auth/check", 401, subject);
    assert.ok(await AuthSession.exists({ _id: sid }));
    const fresh = await request("POST", "/api/auth/login", 200, { body });
    await User.deleteOne({ _id: userId });
    await request("GET", "/api/auth/check", 401, fresh);
  });

  test("session storage failures deny access and never claim logout or issue a cookie", async (t) => {
    const mock = t.mock.method(AuthSession, "create", async () => { throw new Error("Session write unavailable"); });
    try {
      const login = await request("POST", "/api/auth/login", 503, { body: credentials("member") });
      assert.equal(login.issued, null);
    } finally {
      mock.mock.restore();
    }
    await mongoose.disconnect();
    try {
      await request("GET", "/api/auth/check", 503, member);
      const logout = await request("POST", "/api/auth/logout", 503, member);
      assert.equal(logout.issued, null);
      const socket = connectSocket(api, { autoConnect: false, reconnection: false, extraHeaders: { Cookie: member.cookie } });
      try {
        const rejected = once(socket, "connect_error", { signal: AbortSignal.timeout(4000) });
        socket.connect();
        assert.equal((await rejected)[0].message, "UNAUTHORIZED");
      } finally {
        socket.disconnect();
      }
    } finally {
      await ConnectDB();
    }
    await request("GET", "/api/auth/check", 200, member);
  });

  test("production sets and clears the secure session cookie with matching attributes", async () => {
    process.env.NODE_ENV = "production";
    try {
      const login = await request("POST", "/api/auth/login", 200, { body: credentials("member") });
      assert.ok(/Max-Age=\d+; Path=\/; Expires=.*; HttpOnly; Secure; SameSite=Strict/i.test(login.issued));
      const logout = await request("POST", "/api/auth/logout", 200, login);
      assert.ok(/^jwt=; Path=\/; Expires=.*; HttpOnly; Secure; SameSite=Strict/i.test(logout.issued));
    } finally {
      process.env.NODE_ENV = "test";
    }
  });

  test("the hosted proxy preserves cookie sessions and issues only short-lived socket credentials", { timeout: 10000 }, async () => {
    const origin = "https://pathpilot-fixture.vercel.app";
    const apiProxyKey = randomBytes(32).toString("base64url");
    const priorNodeEnv = process.env.NODE_ENV;
    const priorOrigins = process.env.CLIENT_ORIGINS;
    process.env.NODE_ENV = "production";
    process.env.CLIENT_ORIGINS = origin;
    const app = createApp({ apiProxyKey });
    const hostedServer = createServer(app);
    const hostedIo = initSocket(hostedServer, app, { requireTicket: true });
    const clients = [];
    try {
      hostedServer.listen(0, host);
      await once(hostedServer, "listening");
      const base = `http://${host}:${hostedServer.address().port}`;
      const headers = { Origin: origin, "X-PathPilot-Proxy-Key": apiProxyKey };
      const signup = credentials("hosted-proxy");
      await request("GET", "/live", 200, { base });
      await request("GET", "/api/auth/check", 404, { base });
      await request("POST", "/api/auth/signup", 404, { base, body: signup });
      await request("POST", "/api/auth/signup", 403, { base, body: signup,
        headers: { "X-PathPilot-Proxy-Key": apiProxyKey } });
      await request("POST", "/api/auth/signup", 403, { base, body: signup,
        headers: { ...headers, Origin: "https://another.example" } });
      const account = await request("POST", "/api/auth/signup", 201, { base, headers, body: signup });
      const session = { base, headers, cookie: account.cookie };
      assert.match(account.issued, /; HttpOnly; Secure; SameSite=Strict/i);
      assert.doesNotMatch(account.issued, /; Domain=/i);
      await request("GET", "/api/auth/check", 200, session);
      await request("POST", "/api/auth/socket-ticket", 401, { base, headers });
      const { data: { ticket } } = await request("POST", "/api/auth/socket-ticket", 200, session);
      const ticketClaims = jwt.decode(ticket);
      assert.equal(ticketClaims.aud, "pathpilot/socket");
      assert.ok(ticketClaims.jti);
      assert.ok(ticketClaims.exp - ticketClaims.iat <= 60);
      assert.equal(ticketClaims.sessionExp, decodeSession(account).exp);
      await request("GET", "/api/auth/check", 401, {
        base, headers: { ...headers, Authorization: `Bearer ${ticket}` },
      });

      const connect = (auth, extraHeaders) => {
        const client = connectSocket(base, { auth, extraHeaders, transports: ["websocket"],
          autoConnect: false, reconnection: false, forceNew: true });
        clients.push(client);
        return client;
      };
      async function rejectsConnection(auth, extraHeaders) {
        const client = connect(auth, extraHeaders);
        const failure = new Promise((resolve) => client.once("connect_error", resolve));
        client.connect();
        assert.ok(await failure);
      }
      await rejectsConnection({ token: account.cookie.slice(4) }, { Origin: origin, Cookie: account.cookie });
      await rejectsConnection({ ticket }, {});
      await rejectsConnection({ ticket }, { Origin: "https://another.example" });
      const expiredTicket = jwt.sign({ ...ticketClaims, exp: ticketClaims.iat - 1 }, process.env.JWT_SECRET, {
        algorithm: "HS256",
      });
      await rejectsConnection({ ticket: expiredTicket }, { Origin: origin });
      const client = connect({ ticket }, { Origin: origin });
      const connected = once(client, "connect", { signal: AbortSignal.timeout(2500) });
      client.connect();
      await connected;
      assert.equal((await client.timeout(2500).emitWithAck("create-room", {})).ok, true);
      // A valid ticket is one-use even before expiry and while its original socket is active.
      await rejectsConnection({ ticket }, { Origin: origin });
      const { data: { ticket: freshTicket } } = await request("POST", "/api/auth/socket-ticket", 200, session);
      assert.notEqual(jwt.decode(freshTicket).jti, ticketClaims.jti);
      const contenders = Array.from({ length: 2 }, () => connect({ ticket: freshTicket }, { Origin: origin }));
      const outcomes = await Promise.all(contenders.map(async (contender) => {
        const signal = AbortSignal.timeout(2500);
        const outcome = Promise.race([
          once(contender, "connect", { signal }).then(() => contender),
          once(contender, "connect_error", { signal }).then(() => null),
        ]);
        contender.connect();
        return outcome;
      }));
      // Two simultaneous uses of a fresh ticket must produce exactly one socket.
      const successful = outcomes.filter(Boolean);
      assert.equal(successful.length, 1);
      const disconnected = once(client, "disconnect", { signal: AbortSignal.timeout(2500) });
      const freshDisconnected = once(successful[0], "disconnect", { signal: AbortSignal.timeout(2500) });
      const logout = await request("POST", "/api/auth/logout", 200, session);
      assert.match(logout.issued, /^jwt=; Path=\/; .*; HttpOnly; Secure; SameSite=Strict/i);
      await disconnected;
      await freshDisconnected;
      await request("GET", "/api/auth/check", 401, session);
      await rejectsConnection({ ticket }, { Origin: origin });
    } finally {
      clients.forEach((client) => client.disconnect());
      await hostedIo.close();
      process.env.NODE_ENV = priorNodeEnv;
      process.env.CLIENT_ORIGINS = priorOrigins;
    }
  });

  test("goals retain calendar dates, validate targets, and enforce ownership on every mutation", async () => {
    await request("GET", "/api/goal/fetchgoals", 401);
    const goal = { text: "Practice", category: "Projects", targetDate: "2026-12-01", progress: { current: 0, target: 2, unit: "tasks" } };
    await request("POST", "/api/goal/goals", 400, { ...owner, body: { ...goal, progress: { ...goal.progress, target: 0 } } });
    const { data } = await request("POST", "/api/goal/goals", 201, { ...owner, body: goal });
    const id = data._id;
    assert.equal(data.targetDate, "2026-12-01T00:00:00.000Z");
    assert.deepEqual((await request("GET", "/api/goal/fetchgoals", 200, member)).data, []);
    await request("PUT", "/api/goal/updategoals/" + id, 404, { ...member, body: { text: "Different account" } });
    await request("PATCH", "/api/goal/goals/" + id + "/progress", 404, { ...member, body: { current: 1 } });
    await request("DELETE", "/api/goal/deletegoals/" + id, 404, member);
    const completed = await request("PATCH", "/api/goal/goals/" + id + "/progress", 200, { ...owner, body: { current: 2 } });
    assert.equal(completed.data.status, "Completed");
    assert.ok(completed.data.completedAt);
    const reopened = await request("PATCH", "/api/goal/goals/" + id + "/progress", 200, { ...owner, body: { current: 1 } });
    assert.equal(reopened.data.completed, false);
    assert.equal(reopened.data.completedAt, null);
    assert.equal(reopened.data.status, "In Progress");
    await request("PUT", "/api/goal/updategoals/" + id, 200, { ...owner, body: { text: "Edited", status: "Archived" } });
    assert.equal((await request("GET", "/api/goal/fetchgoals", 200, owner)).data[0].status, "Archived");
    await request("DELETE", "/api/goal/deletegoals/" + id, 200, owner);
  });

  test("editing a started goal before its first unit preserves its status and reminder eligibility", async () => {
    const fields = { text: "Prepare an outline", category: "Projects", status: "In Progress",
      progress: { current: 0, target: 2, unit: "sessions" } };
    const { data: goal } = await request("POST", "/api/goal/goals", 201, { ...owner, body: fields });
    try {
      const { data } = await request("PUT", "/api/goal/updategoals/" + goal._id, 200, {
        ...owner, body: { text: "Prepare two outlines", progress: { target: 3, unit: "outlines" } },
      });
      assert.equal(data.status, "In Progress");
      assert.equal(data.progress.current, 0);
      assert.equal(data.completedAt, null);
    } finally {
      await request("DELETE", "/api/goal/deletegoals/" + goal._id, 200, owner);
    }
  });

  test("community edit and delete ownership, concurrent likes, and comments", async () => {
    await request("GET", "/api/community/fetch", 401);
    const body = { title: "Practice discussion", content: "A useful synthetic discussion.", category: "General" };
    const { data: post } = await request("POST", "/api/community/create", 201, { ...owner, body });
    const id = post._id;
    assert.equal(post.userId._id, owner.data._id);
    await request("PUT", "/api/community/update/" + id, 404, { ...member, body: { title: "Another user" } });
    await request("DELETE", "/api/community/delete/" + id, 404, member);
    await request("PUT", "/api/community/update/" + id, 200, { ...owner, body: { title: "Edited discussion" } });
    const like = "/api/community/posts/" + id + "/like";
    await Promise.all([owner, member].map((account) => request("POST", like, 200, account)));
    const feed = await request("GET", "/api/community/fetch", 200, owner);
    assert.equal(feed.data[0].likeCount, 2);
    assert.equal((await request("POST", like, 200, member)).data.likeCount, 1);
    const comment = "/api/community/add/" + id + "/comments";
    await request("POST", comment, 400, { ...member, body: { content: " " } });
    assert.equal((await request("POST", comment, 200, { ...member, body: { content: "A valid comment" } })).data.commentCount, 1);
    await request("DELETE", "/api/community/delete/" + id, 200, owner);
  });

  test("avatar validation and failure, summaries, resume save, logout cookie and HTTP errors", async () => {
    await request("PUT", "/api/auth/update-profile", 400, { ...owner, body: { profilePic: "not an image" } });
    avatarFails = true;
    await request("PUT", "/api/auth/update-profile", 502, { ...owner, body: { profilePic: sample } });
    avatarFails = false;
    avatarHasInvalidUrl = true;
    await request("PUT", "/api/auth/update-profile", 502, { ...owner, body: { profilePic: sample } });
    avatarHasInvalidUrl = false;
    const priorFolder = process.env.CLOUDINARY_AVATAR_ASSET_FOLDER;
    try {
      process.env.CLOUDINARY_AVATAR_ASSET_FOLDER = "pathpilot-avatars";
      assert.match((await request("PUT", "/api/auth/update-profile", 200, { ...owner, body: { profilePic: sample } })).data.profilePic,
        /\/pathpilot-avatars\/[a-f0-9]{24}\/[a-f0-9-]+\.png$/);
      assert.equal(avatarAssetFolder, "pathpilot-avatars");
    } finally {
      if (priorFolder === undefined) delete process.env.CLOUDINARY_AVATAR_ASSET_FOLDER;
      else process.env.CLOUDINARY_AVATAR_ASSET_FOLDER = priorFolder;
    }
    await request("POST", "/api/resume/save", 401, { body: { resumeText: "Sample" } });
    await request("POST", "/api/resume/save", 201, { ...owner, body: { resumeText: "Sample" } });
    await request("POST", "/api/resume/summarize", 400, { ...owner, body: { text: " " } });
    assert.equal((await request("POST", "/api/resume/summarize", 200, { ...owner, body: { text: "Sample" } })).data.summary, "Sample.");
    const disposable = await request("POST", "/api/auth/login", 200, { body: credentials("owner") });
    assert.ok(/^jwt=;/.test((await request("POST", "/api/auth/logout", 200, disposable)).issued));
    await request("GET", "/api/auth/check", 401);
    await request("POST", "/api/auth/login", 403, { body: credentials("member"), headers: { Origin: "https://example.invalid" } });
    await request("GET", "/api/not-found", 404);
  });

  test("avatars compare-and-set and public community author fields remain current", async () => {
    const person = await request("POST", "/api/auth/signup", 201, { body: credentials("avatar-race") });
    const path = "/api/auth/update-profile";
    const auth = "/api/auth/check";
    const payload = { profilePic: sample, accountId: person.data._id };
    const { data: post } = await request("POST", "/api/community/create", 201, { ...person, body: {
      title: "Photo race fixture", content: "This synthetic post checks author projection.", category: "General",
    } });
    const comment = "/api/community/add/" + post._id + "/comments";
    await request("POST", comment, 200, { ...person, body: { content: "Synthetic author comment" } });
    await request("PUT", path, 409, { ...member, body: payload });
    const stale = await request("GET", "/api/applications/summary", 409, { ...member, headers: { "X-PathPilot-Account": person.data._id } });
    assert.equal(stale.data.code, "ACCOUNT_CHANGED");
    const { data: first } = await request("PUT", path, 200, { ...person, body: payload });
    const providerUpload = cloudinary.uploader.upload;
    const seenIds = [];
    let release;
    const waiting = new Promise((resolve) => { release = resolve; });
    cloudinary.uploader.upload = async (_data, { public_id }) => {
      seenIds.push(public_id);
      if (seenIds.length === 2) release();
      await waiting;
      return mockPhoto(public_id);
    };
    try {
      const attempts = await Promise.all([1, 2].map(async () => {
        const response = await originalFetch(api + path, { method: "PUT", signal: AbortSignal.timeout(5000),
          headers: { Cookie: person.cookie, "Content-Type": "application/json" }, body: JSON.stringify(payload) });
        return { status: response.status, body: await response.json() };
      }));
      assert.deepEqual(attempts.map(({ status }) => status).sort(), [200, 409]);
      const kept = attempts.find(({ status }) => status === 200).body.profilePic;
      const discarded = seenIds.find((id) => !kept.includes(id));
      assert(unpublished.includes(discarded));
      assert(!unpublished.some((id) => kept.includes(id) || first.profilePic.includes(id)));
      const { data: self } = await request("GET", auth, 200, person);
      assert.equal(self.profilePic, kept);
      const { data: feed } = await request("GET", "/api/community/fetch", 200, member);
      const stored = feed.find(({ _id }) => _id === post._id);
      for (const author of [stored.userId, stored.comments[0].userId]) {
        assert.deepEqual(Object.keys(author).sort(), ["_id", "fullName", "profilePic"]);
        assert.equal(author.profilePic, kept);
      }
      // Historical content stays stored, but an author with no confirmed adult eligibility is not exposed.
      await User.deleteOne({ _id: person.data._id });
      const deleted = (await request("GET", "/api/community/fetch", 200, member)).data.find(({ _id }) => _id === post._id);
      assert.equal(deleted, undefined);
      assert.ok(await CommunityPost.exists({ _id: post._id }));
    } finally {
      cloudinary.uploader.upload = providerUpload;
    }
  });

  test("socket authentication, room capacity, relay and leave", { timeout: 10000 }, async () => {
    const clients = [null, owner, member, visitor].map((account) => connectSocket(api, {
      autoConnect: false, reconnection: false, forceNew: true,
      extraHeaders: account ? { Cookie: account.cookie } : undefined,
    }));
    const [anon, host, guest, extra] = clients;
    try {
      const rejected = once(anon, "connect_error");
      anon.connect();
      assert.equal((await rejected)[0].message, "UNAUTHORIZED");
      for (const socket of [host, guest, extra]) {
        const joined = once(socket, "connect");
        socket.connect();
        await joined;
      }
      const room = await host.timeout(1000).emitWithAck("create-room", {});
      assert.ok(room.ok);
      const arrived = once(host, "peer-joined");
      const joined = await guest.timeout(1000).emitWithAck("join-room", { roomId: room.roomId });
      assert.ok(joined.ok);
      await arrived;
      let repeatedArrivals = 0;
      host.on("peer-joined", () => repeatedArrivals++);
      assert.deepEqual(await guest.timeout(1000).emitWithAck("join-room", { roomId: room.roomId }), joined);
      assert.equal((await extra.timeout(1000).emitWithAck("join-room", { roomId: room.roomId })).error, "ROOM_FULL");
      let outsiders = 0;
      extra.on("chat-message", () => outsiders++);
      const chat = once(guest, "chat-message");
      host.emit("chat-message", { text: "Synthetic chat" });
      assert.equal((await chat)[0].text, "Synthetic chat");
      const signal = once(guest, "signal");
      host.emit("signal", { type: "offer", data: { type: "offer", sdp: "synthetic SDP" } });
      assert.equal((await signal)[0].type, "offer");
      const departed = once(host, "peer-left");
      guest.emit("leave-room");
      await departed;
      await delay(30);
      assert.equal(repeatedArrivals, 0);
      assert.equal(outsiders, 0);
    } finally {
      clients.forEach((socket) => socket.disconnect());
    }
  });

  test("socket logout disconnects the current session and blocks its next handshake", { timeout: 10000 }, async () => {
    const first = await request("POST", "/api/auth/login", 200, { body: credentials("member") });
    const second = await request("POST", "/api/auth/login", 200, { body: credentials("member") });
    const sockets = [first, second].map(({ cookie }) => connectSocket(api, {
      autoConnect: false, reconnection: false, forceNew: true, extraHeaders: { Cookie: cookie },
    }));
    const [revoked, remaining] = sockets;
    try {
      await Promise.all(sockets.map((socket) => {
        const connected = once(socket, "connect", { signal: AbortSignal.timeout(3000) });
        socket.connect();
        return connected;
      }));
      const disconnected = once(revoked, "disconnect", { signal: AbortSignal.timeout(3000) });
      await request("POST", "/api/auth/logout", 200, first);
      assert.equal((await disconnected)[0], "io server disconnect");
      assert.ok((await remaining.timeout(1000).emitWithAck("create-room", {})).ok);
      const rejected = once(revoked, "connect_error", { signal: AbortSignal.timeout(3000) });
      revoked.connect();
      assert.equal((await rejected)[0].message, "UNAUTHORIZED");
    } finally {
      sockets.forEach((socket) => socket.disconnect());
    }
  });

  test("an established socket checks shared revocation before dispatching protected events", { timeout: 10000 }, async () => {
    const participant = await request("POST", "/api/auth/login", 200, { body: credentials("member") });
    const socket = connectSocket(api, { autoConnect: false, reconnection: false, extraHeaders: { Cookie: participant.cookie } });
    try {
      const connected = once(socket, "connect", { signal: AbortSignal.timeout(3000) });
      socket.connect();
      await connected;
      assert.ok((await socket.timeout(1000).emitWithAck("create-room", {})).ok);
      await AuthSession.updateOne({ _id: decodeSession(participant).sid }, { revokedAt: new Date() });
      const disconnected = once(socket, "disconnect", { signal: AbortSignal.timeout(3000) });
      const event = assert.rejects(socket.timeout(1000).emitWithAck("create-room", {}));
      assert.equal((await disconnected)[0], "io server disconnect");
      await event;
    } finally {
      socket.disconnect();
    }
  });

  test("provider quota and established socket expiration", { timeout: 10000 }, async () => {
    const summary = "/api/resume/summarize";
    for (let count = 0; count < 16; count++) {
      await request("POST", summary, 200, { ...visitor, body: { text: "Synthetic quota check" } });
    }
    await request("POST", summary, 429, { ...visitor, body: { text: "Synthetic quota check" } });
    const { userId, sid } = decodeSession(visitor);
    const token = sessionFixture({ userId, sid }, { expiresIn: 2 });
    const socket = connectSocket(api, { autoConnect: false, reconnection: false, auth: { token } });
    try {
      const connected = once(socket, "connect", { signal: AbortSignal.timeout(3000) });
      socket.connect();
      await connected;
      const [reason] = await once(socket, "disconnect", { signal: AbortSignal.timeout(4000) });
      assert.equal(reason, "io server disconnect");
    } finally {
      socket.disconnect();
    }
  });
  test("applications support CRUD, date filtering and strict ownership", async () => {
    const endpoint = "/api/applications";
    const fields = { company: "Sample (Lab)", title: "Student developer", stage: "Saved", deadline: "2026-11-28",
      nextEventOn: "2026-11-27", compensation: "Discuss during interview", url: "https://example.invalid/jobs/3", workMode: "Hybrid" };
    await request("GET", endpoint, 401);
    await request("POST", endpoint, 400, { ...owner, body: { ...fields, deadline: "2026-02-30" } });
    await request("POST", endpoint, 400, { ...owner, body: { ...fields, userId: member.data._id } });
    await request("POST", endpoint, 400, { ...owner, body: { ...fields, stage: "Selected automatically" } });
    await request("POST", endpoint, 400, { ...owner, body: { ...fields, url: "javascript:alert(1)" } });
    const { data: created } = await request("POST", endpoint, 201, { ...owner, body: fields });
    assert.equal(created.deadline, "2026-11-28T00:00:00.000Z");
    const route = endpoint + "/" + created._id;
    const dates = await request("GET", endpoint + "/deadlines?today=2026-11-27", 200, owner);
    assert.deepEqual(dates.data.deadlines.totals, [{ _id: false, count: 1 }]);
    assert.equal(dates.data.next.rows[0]._id, created._id);
    assert.equal((await request("GET", endpoint + "/deadlines?today=2026-11-27", 200, member)).data.next.rows.length, 0);
    assert.equal((await request("GET", endpoint + "?search=%28Lab%29&stage=Saved", 200, owner)).data.filtered, 1);
    assert.equal((await request("GET", endpoint, 200, member)).data.total, 0);
    const summary = await request("GET", endpoint + "/summary", 200, owner);
    assert.deepEqual(summary.data, { stages: { Saved: 1 }, total: 1 });
    assert.deepEqual((await request("GET", endpoint + "/summary", 200, member)).data, { stages: {}, total: 0 });
    await request("GET", route, 404, member);
    await request("PATCH", route, 404, { ...member, body: { stage: "Interview" } });
    await request("DELETE", route, 404, member);
    await request("GET", endpoint + "/bad", 400, owner);
    const patched = await request("PATCH", route, 200, { ...owner, body: { stage: "Interview" } });
    assert.equal(patched.data.stage, "Interview");
    for (const stage of ["Saved", "Applied", "Assessment", "Interview", "Offer received", "Accepted", "Rejected", "Withdrawn"]) {
      const result = await request("PATCH", route, 200, { ...owner, body: { stage } });
      assert.equal(result.data.stage, stage);
    }
    assert.equal((await request("GET", route, 200, owner)).data.company, fields.company);
    await request("DELETE", route, 200, owner);
    await request("GET", route, 404, owner);
  });

  test("question catalog and practice use stable identifiers and isolate per-user state", async () => {
    await request("GET", "/api/interviews/catalog", 401);
    const { data: { version, questions } } = await request("GET", "/api/interviews/catalog", 200, owner);
    assert.equal(version, 1);
    assert.ok(questions.length >= 60 && questions.length <= 90);
    assert.equal(new Set(questions.map(({ id }) => id)).size, questions.length);
    assert.equal(new Set(questions.map(({ category }) => category)).size, 9);
    assert.ok(questions.every(({ answer, tags }) => answer.length > 15 && tags.length > 0));
    const route = "/api/interviews/progress";
    const question = route + "/" + questions[0].id;
    await request("PUT", route + "/unknown", 404, { ...owner, body: { practiced: true } });
    await request("PUT", question, 400, { ...owner, body: { practiced: "true" } });
    await Promise.all([
      request("PUT", question, 200, { ...owner, body: { practiced: true } }),
      request("PUT", question, 200, { ...owner, body: { revision: true } }),
    ]);
    const row = await request("PUT", question, 200, { ...owner, body: { notes: "Revisit memory layout." } });
    assert.equal(row.data.practiced, true);
    assert.equal(row.data.revision, true);
    assert.equal((await request("GET", route, 200, owner)).data.length, 1);
    assert.equal((await request("GET", route, 200, member)).data.length, 0);
  });

  test("bookmarks are idempotent, account-scoped and omit deleted posts", async () => {
    const endpoint = "/api/bookmarks";
    const post = await request("POST", "/api/community/create", 201, { ...owner, body: {
      title: "Bookmark fixture", content: "A valid synthetic discussion that may be saved.", category: "General",
    } });
    const route = endpoint + "/" + post.data._id;
    await request("PUT", route, 401);
    await request("PUT", endpoint + "/invalid", 400, member);
    await Promise.all([request("PUT", route, 200, member), request("PUT", route, 200, member)]);
    assert.deepEqual((await request("GET", endpoint, 200, member)).data.ids, [post.data._id]);
    assert.deepEqual((await request("GET", endpoint, 200, owner)).data.ids, []);
    await request("DELETE", route, 200, member);
    await request("DELETE", route, 200, member);
    assert.deepEqual((await request("GET", endpoint, 200, member)).data.ids, []);
    await request("PUT", route, 200, member);
    await request("DELETE", "/api/community/delete/" + post.data._id, 200, owner);
    assert.deepEqual((await request("GET", endpoint, 200, member)).data.ids, []);
    await request("PUT", route, 404, member);
  });

  test("local resume refinements preserve facts without transmitting selected text", async () => {
    const url = "/api/resume/summarize";
    const prior = globalThis.fetch;
    const token = process.env.GROQ_API_KEY;
    delete process.env.GROQ_API_KEY;
    let calls = 0;
    globalThis.fetch = async () => { calls++; throw new Error("Unexpected provider request"); };
    try {
      const local = await request("POST", "/api/auth/signup", 201, { body: credentials("local-refinement") });
      for (const task of ["summary-refine", "experience", "project"]) {
        const { data } = await request("POST", url, 200, { ...local,
          body: { task, text: "utilized Java in order to compare 12 results. No React experience." },
        });
        assert.match(data.summary, /Used Java to compare 12 results\./u);
        assert.match(data.summary, /No React experience\./u);
      }
      const long = "Documented " + "a".repeat(1900) + ".\nFinal project detail.";
      const { data } = await request("POST", url, 200, { ...local, body: { task: "project", text: long } });
      assert.match(data.summary, /Final project detail\.$/u);
      await request("POST", url, 422, { ...local, body: { task: "project", text: "..." } });
      const summary = await request("POST", url, 200, { ...local, body: { task: "summary", text: "Built a sample dashboard." } });
      assert.equal(summary.data.summary, "Built a sample dashboard.");
      const qualified = await request("POST", url, 200, { ...local, body: { task: "summary", role: "iOS",
        text: "iOS prototype only. Used SQLite. Checked 12 sample rows. Did not ship the prototype.\n\nUpdated a sample README." } });
      assert.match(qualified.data.summary, /^iOS prototype only\. Used SQLite\. Checked 12 sample rows\. Did not ship the prototype\./u);
      assert.deepEqual((await request("GET", "/api/resume/assistant", 200, local)).data, { provider: "local", tasks: [] });
      await request("POST", url, 503, { ...local, body: { provider: "hosted", text: "Built a sample dashboard." } });
      assert.equal(calls, 0);
    } finally {
      globalThis.fetch = prior;
      if (token === undefined) delete process.env.GROQ_API_KEY;
      else process.env.GROQ_API_KEY = token;
    }
  });

  test("production writing requires the authenticated proxy, explicit consent and an atomic rolling quota", async () => {
    const origin = "https://pathpilot-fixture.vercel.app";
    const apiProxyKey = randomBytes(32).toString("base64url");
    const restore = hostedEnvironment({ NODE_ENV: "production", CLIENT_ORIGINS: origin,
      GROQ_PRODUCTION_APPROVED: "true", GROQ_DAILY_LIMIT: "2", GROQ_ACCOUNT_DAILY_LIMIT: "1" });
    const fixture = createServer(createApp({ apiProxyKey }));
    fixture.listen(0, host);
    await once(fixture, "listening");
    const base = "http://" + host + ":" + fixture.address().port;
    const headers = { Origin: origin, "X-PathPilot-Proxy-Key": apiProxyKey };
    const options = { base, headers, cookie: member.cookie };
    const route = "/api/resume/summarize";
    const body = { provider: "hosted", task: "project", text: "I utilized SQLite.", consent: true, adultConfirmed: true };
    const priorFetch = globalThis.fetch;
    let calls = 0;
    globalThis.fetch = async () => {
      calls++;
      return Response.json({ model: groqModel, choices: [{ finish_reason: "stop", message: {
        content: JSON.stringify({ suggestions: [{ source: 0, text: "Used SQLite." }] }),
      } }] });
    };
    try {
      await request("GET", "/api/resume/assistant", 404, { base, cookie: member.cookie });
      await request("GET", "/api/resume/assistant", 401, { base, headers });
      const offered = await request("GET", "/api/resume/assistant", 200, { ...options, headers: { "X-PathPilot-Proxy-Key": apiProxyKey } });
      assert.equal(offered.data.provider, "hosted");
      await request("POST", route, 403, { ...options, headers: { ...headers, Origin: "https://unapproved.example" }, body });
      await request("POST", route, 400, { ...options, body: { ...body, consent: false } });
      assert.equal(calls, 0);
      await request("POST", route, 200, { ...options, body });
      await request("POST", route, 429, { ...options, body });
      assert.equal(calls, 1);
      assert.match((await request("POST", route, 200, { ...options, body: { text: body.text } })).data.summary, /SQLite/u);
      const results = await Promise.all(Array.from({ length: 8 }, () =>
        reserveWritingAttempt(String(owner.data._id), { total: 2, perAccount: 1 })));
      assert.equal(results.filter(Boolean).length, 1);
      assert.equal(await reserveWritingAttempt(String(visitor.data._id), { total: 2, perAccount: 1 }), false);
      const record = await WritingQuota.findById("groq-production").lean();
      assert.equal(record.attempts.length, 2);
      assert.equal((await WritingQuota.collection.indexes()).find((index) => index.key.expiresAt === 1).expireAfterSeconds, 0);
      await WritingQuota.updateOne({ _id: record._id }, { $set: { "attempts.$[].at": new Date(Date.now() - 86_400_001) } });
      assert.equal(await reserveWritingAttempt(String(member.data._id), { total: 2, perAccount: 1 }), true);
      assert.equal((await WritingQuota.findById(record._id)).attempts.length, 1);
    } finally {
      restore();
      globalThis.fetch = priorFetch;
      await new Promise((resolve) => fixture.close(resolve));
      await WritingQuota.deleteOne({ _id: "groq-production" });
    }
  });

  test("hosted route requires a private adult session, explicit consent and a minimized excerpt", async () => {
    const account = await request("POST", "/api/auth/signup", 201, { body: credentials("hosted-eligibility") });
    const restore = hostedEnvironment({ GROQ_HOSTED_ENABLED: "false", GROQ_APPROVED_ACCOUNT_IDS: account.data._id });
    const prior = globalThis.fetch;
    const route = "/api/resume/summarize";
    const settings = "/api/resume/assistant";
    const session = { ...account, headers: { Origin: hostedOrigin } };
    const body = { provider: "hosted", task: "project", text: "Built a sample project.", adultConfirmed: true, consent: true };
    let calls = 0;
    globalThis.fetch = async () => { calls++; throw Error("Unexpected provider dispatch"); };
    try {
      await request("GET", settings, 401);
      assert.deepEqual((await request("GET", settings, 200, session)).data, { provider: "local", tasks: [] });
      await request("POST", route, 503, { ...session, body });
      process.env.GROQ_HOSTED_ENABLED = "true";
      assert.deepEqual((await request("GET", settings, 200, session)).data, { provider: "hosted", maxInput: 1800 });
      const unapproved = { ...member, headers: { Origin: hostedOrigin } };
      assert.deepEqual((await request("GET", settings, 200, unapproved)).data, { provider: "local", tasks: [] });
      await request("POST", route, 403, { ...unapproved, body });
      await request("POST", route, 403, { ...account, body });
      await request("POST", route, 403, { ...session, headers: { ...session.headers, Forwarded: "for=192.0.2.5" }, body });
      await request("POST", route, 403, { ...session, body: { ...body, adultConfirmed: "true" } });
      await request("POST", route, 400, { ...session, body: { ...body, consent: false } });
      await request("POST", route, 400, { ...session, body: { ...body, role: "private target" } });
      const rejected = await request("POST", route, 422, { ...session, body: { ...body, text: "Contact me at example@example.invalid." } });
      assert.doesNotMatch(rejected.data.message, /example@|synthetic-key/u);
      delete process.env.GROQ_APPROVED_ACCOUNT_IDS;
      assert.deepEqual((await request("GET", settings, 200, session)).data, { provider: "local", tasks: [] });
      await request("POST", route, 403, { ...session, body });

      await User.updateOne({ _id: account.data._id }, { $set: { hostedWritingAccess: "approved" } });
      assert.equal((await request("GET", settings, 200, session)).data.provider, "hosted");
      assert.equal((await request("GET", "/api/auth/check", 200, session)).data.hostedWritingAccess, undefined);

      process.env.GROQ_APPROVED_ACCOUNT_IDS = account.data._id;
      await User.updateOne({ _id: account.data._id }, { $set: { hostedWritingAccess: "revoked" } });
      assert.equal((await request("GET", settings, 200, session)).data.provider, "local");
      await request("POST", route, 403, { ...session, body });
      assert.equal(calls, 0);
    } finally { globalThis.fetch = prior; restore(); }
  });

  test("hosted route accepts newly entered facts and refuses a changed numerical claim", async () => {
    const account = await request("POST", "/api/auth/signup", 201, { body: credentials("hosted-grounding") });
    const restore = hostedEnvironment({ GROQ_APPROVED_ACCOUNT_IDS: account.data._id });
    const prior = globalThis.fetch;
    const route = "/api/resume/summarize";
    const session = { ...account, headers: { Origin: hostedOrigin } };
    const text = "I utilized React in order to test 12 sample filters. I did not deploy the feature.";
    const body = { provider: "hosted", task: "experience", text, adultConfirmed: true, consent: true };
    let count = 12;
    globalThis.fetch = async (url, options) => {
      assert.equal(url, "https://api.groq.com/openai/v1/chat/completions");
      const body = JSON.parse(options.body);
      assert.equal(body.model, groqModel);
      assert.deepEqual(JSON.parse(body.messages[1].content), ["I utilized React in order to test 12 sample filters.", "I did not deploy the feature."]);
      const content = JSON.stringify({ suggestions: [{ source: 0, text: "Used React to test " + count + " sample filters." },
        { source: 1, text: "Didn't deploy the feature." }] });
      return Response.json({ model: groqModel, choices: [{ finish_reason: "stop", message: { content, reasoning: "private" } }] });
    };
    try {
      assert.deepEqual((await request("POST", route, 200, { ...session, body })).data,
        { summary: "Used React to test 12 sample filters.\nDidn't deploy the feature." });
      count = 120;
      await request("POST", route, 422, { ...session, body });
    } finally { globalThis.fetch = prior; restore(); }
  });

  test("provider failure and quota cooldown keep local wording available", async () => {
    const account = await request("POST", "/api/auth/signup", 201, { body: credentials("hosted-recovery") });
    const restore = hostedEnvironment({ GROQ_APPROVED_ACCOUNT_IDS: account.data._id });
    const prior = globalThis.fetch;
    const route = "/api/resume/summarize";
    const session = { ...account, headers: { Origin: hostedOrigin } };
    const body = { provider: "hosted", task: "project", text: "I utilized SQLite.", adultConfirmed: true, consent: true };
    let status = 403;
    let calls = 0;
    globalThis.fetch = async () => { calls++; return new Response("raw provider string", { status, headers: { "retry-after": "9" } }); };
    try {
      assert.doesNotMatch((await request("POST", route, 503, { ...session, body })).data.message, /raw provider string/u);
      status = 429;
      const quota = await request("POST", route, 429, { ...session, body });
      assert.equal(quota.retryAfter, "9");
      await request("POST", route, 429, { ...session, body });
      assert.equal(calls, 2);
      assert.match((await request("POST", route, 200, { ...session, body: { text: body.text } })).data.summary, /SQLite/u);
      await request("POST", route, 400, { ...session, body: { ...body, provider: "unknown" } });
      assert.equal(calls, 2);
    } finally { globalThis.fetch = prior; restore(); }
  });

  test("hosted mode fails closed for an unapproved model or public deployment", async () => {
    const restore = hostedEnvironment({ NODE_ENV: "test", GROQ_MODEL: "unapproved-model" });
    const route = "/api/resume/summarize";
    const session = { ...member, headers: { Origin: hostedOrigin } };
    const body = { provider: "hosted", text: "Built a sample dashboard.", adultConfirmed: true, consent: true };
    try {
      await request("POST", route, 503, { ...session, body });
      process.env.GROQ_MODEL = groqModel;
      process.env.HOST = "0.0.0.0";
      assert.deepEqual((await request("GET", "/api/resume/assistant", 200, session)).data, { provider: "local", tasks: [] });
      await request("POST", route, 503, { ...session, body });

      process.env.HOST = "127.0.0.1";
      process.env.NODE_ENV = "production";
      const account = await request("POST", "/api/auth/signup", 201, { body: credentials("production-cookie") });
      assert.match(account.issued, /; Secure(?:;|$)/u);
      assert.match(account.issued, /; HttpOnly(?:;|$)/u);
      assert.match(account.issued, /; SameSite=Strict(?:;|$)/u);
      await User.updateOne({ _id: account.data._id }, { $set: { hostedWritingAccess: "approved" } });
      const approved = { ...account, headers: { Origin: hostedOrigin } };
      assert.equal((await request("GET", "/api/resume/assistant", 200, approved)).data.provider, "local");
      await request("POST", route, 503, { ...approved, body });
    } finally { restore(); }
  });

});

const legacyHash = "$2a$10$w4Iki8m.CL52zhtXuqBsrOcz/I0G4kQ5iPlGqY1hZDhk1VcBlCD5q";
