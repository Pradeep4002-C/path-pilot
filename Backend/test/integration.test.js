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
import { randomBytes } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import { v2 as cloudinary } from "cloudinary";
import { createApp } from "../src/app.js";
import { ConnectDB } from "../src/lib/db.js";
import { initSocket } from "../src/lib/socket.js";
import User from "../src/models/User.model.js";

const requireFrontend = createRequire(new URL("../../Frontend/package.json", import.meta.url));
const { io: connectSocket } = requireFrontend("socket.io-client");
const host = "127.0.0.1";
let root, directory, mongo, server, io, api;
let owner, member, visitor;
let avatarFails = false;
const originalFetch = globalThis.fetch;
const originalUpload = cloudinary.uploader.upload;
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
  const { body, cookie, headers = {} } = options;
  const res = await originalFetch(api + route, {
    method,
    headers: { ...(cookie ? { Cookie: cookie } : {}), ...(body ? { "Content-Type": "application/json" } : {}), ...headers },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(5000),
  });
  const data = await res.json();
  assert.equal(res.status, status, `${method} ${route}: ${JSON.stringify(data)}`);
  const issued = res.headers.get("set-cookie");
  return { data, issued, cookie: issued?.split(";")[0] };
}

const credentials = (name) => ({
  email: `${name}@example.invalid`,
  fullName: `Synthetic ${name}`,
  password: "pathpilot-regression-password",
});

before(async () => {
  root = await realpath(tmpdir());
  directory = await mkdtemp(join(root, "pathpilot-test-"));
  const port = await freePort();
  Object.assign(process.env, {
    NODE_ENV: "test", JWT_SECRET: randomBytes(32).toString("hex"),
    MONGODB_URI: `mongodb://${host}:${port}/pathpilot_test`,
    CLOUDINARY_CLOUD_NAME: "test", CLOUDINARY_API_KEY: "test", CLOUDINARY_API_SECRET: "test",
    HF_API_TOKEN: "test", HF_SUMMARIZE_URL: "https://example.invalid/summarize",
    CLIENT_ORIGINS: "http://localhost:5173",
  });
  mongo = spawn(process.env.MONGOD_BINARY || "mongod", [
    "--bind_ip", host, "--port", String(port), "--dbpath", directory, "--logpath", join(directory, "mongod.log"),
  ], { stdio: "ignore", windowsHide: true });
  await once(mongo, "spawn");
  await ConnectDB();
  cloudinary.uploader.upload = async () => {
    if (avatarFails) throw new Error("Synthetic provider failure");
    return { secure_url: "https://example.invalid/avatar.png" };
  };
  globalThis.fetch = async (url) => {
    assert.equal(url, "https://example.invalid/summarize");
    return Response.json([{ summary_text: "Synthetic summary." }]);
  };
  server = createServer(createApp());
  io = initSocket(server);
  server.listen(0, host);
  await once(server, "listening");
  api = `http://${host}:${server.address().port}`;
}, { timeout: 15000 });

after(async () => {
  globalThis.fetch = originalFetch;
  cloudinary.uploader.upload = originalUpload;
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
    await request("GET", "/api/auth/check", 401);
    await request("POST", "/api/auth/signup", 400, { body: { ...credentials("invalid"), email: "invalid" } });
    owner = await request("POST", "/api/auth/signup", 201, {
      body: { ...credentials("Owner"), email: " Owner@EXAMPLE.INVALID " },
    });
    assert.equal(owner.data.email, "owner@example.invalid");
    assert.match(owner.issued, /HttpOnly/i);
    assert.match(owner.issued, /SameSite=Strict/i);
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
    await request("POST", "/api/auth/login", 200, { body: { email: "legacy@example.invalid", password: "test" } });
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
    assert.match((await request("PUT", "/api/auth/update-profile", 200, { ...owner, body: { profilePic: sample } })).data.profilePic, /avatar\.png$/);
    await request("POST", "/api/resume/save", 401, { body: { resumeText: "Sample" } });
    await request("POST", "/api/resume/save", 201, { ...owner, body: { resumeText: "Sample" } });
    await request("POST", "/api/resume/summarize", 400, { ...owner, body: { text: " " } });
    assert.equal((await request("POST", "/api/resume/summarize", 200, { ...owner, body: { text: "Sample" } })).data.summary, "Synthetic summary.");
    assert.match((await request("POST", "/api/auth/logout", 200, owner)).issued, /^jwt=;/);
    await request("GET", "/api/auth/check", 401);
    await request("POST", "/api/auth/login", 403, { body: credentials("member"), headers: { Origin: "https://example.invalid" } });
    await request("GET", "/api/not-found", 404);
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
      assert.equal(outsiders, 0);
    } finally {
      clients.forEach((socket) => socket.disconnect());
    }
  });

  test("provider quota and established socket expiration", { timeout: 10000 }, async () => {
    const summary = "/api/resume/summarize";
    for (let count = 0; count < 8; count++) {
      await request("POST", summary, 200, { ...visitor, body: { text: "Synthetic quota check" } });
    }
    await request("POST", summary, 429, { ...visitor, body: { text: "Synthetic quota check" } });
    const token = jwt.sign({ userId: visitor.data._id }, process.env.JWT_SECRET, { expiresIn: 2 });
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
});

const legacyHash = "$2a$10$w4Iki8m.CL52zhtXuqBsrOcz/I0G4kQ5iPlGqY1hZDhk1VcBlCD5q";
