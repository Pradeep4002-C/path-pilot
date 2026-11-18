import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import User from '../models/User.model.js';

// Origins allowed to open a signalling connection. Kept in sync with the
// Express CORS config in src/index.js.
const ALLOWED_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:5174",
    "http://127.0.0.1:5174",
];

// Room ids accepted from clients (socket.io auto-generated ids / our uuid /
// the previous firebase-style ids). Kept deliberately strict so a client
// cannot slip arbitrary data into room routing.
const ROOM_ID_RE = /^[A-Za-z0-9_-]{6,64}$/;

// A room holds at most two participants (one-to-one video calling).
const MAX_ROOM_SIZE = 2;

// roomId -> Map<socketId, { id, fullName }>
const rooms = new Map();

function parseCookies(header = "") {
    const out = {};
    header.split(";").forEach((part) => {
        const idx = part.indexOf("=");
        if (idx === -1) return;
        const key = part.slice(0, idx).trim();
        const value = part.slice(idx + 1).trim();
        if (key) {
            try {
                out[key] = decodeURIComponent(value);
            } catch {
                out[key] = value;
            }
        }
    });
    return out;
}

// Only expose non-sensitive profile fields over the signalling channel.
const publicUser = (user) => ({ id: String(user._id ?? user.id), fullName: user.fullName });

export function initSocket(httpServer) {
    const io = new Server(httpServer, {
        cors: {
            origin: ALLOWED_ORIGINS,
            credentials: true,
            methods: ["GET", "POST"],
        },
    });

    // Every signalling connection must be an authenticated PathPilot user.
    // We reuse the existing JWT (httpOnly `jwt` cookie, or an explicit token)
    // and the same secret as the REST API.
    io.use(async (socket, next) => {
        try {
            let token = null;
            const cookies = parseCookies(socket.handshake.headers?.cookie);
            if (cookies.jwt) token = cookies.jwt;
            else if (socket.handshake.auth?.token) token = socket.handshake.auth.token;

            if (!token) return next(new Error("UNAUTHORIZED"));

            const decoded = jwt.verify(token, process.env.JWT_SECRET);
            const user = await User.findById(decoded.userId).select("_id fullName");
            if (!user) return next(new Error("UNAUTHORIZED"));

            socket.data.user = publicUser(user);
            next();
        } catch {
            next(new Error("UNAUTHORIZED"));
        }
    });

    const getRoom = (roomId) => rooms.get(roomId);

    const removeFromRoom = (socket) => {
        const roomId = socket.data.roomId;
        if (!roomId) return;
        const room = rooms.get(roomId);
        socket.data.roomId = null;
        if (room) {
            room.delete(socket.id);
            socket.to(roomId).emit("peer-left", { socketId: socket.id });
            if (room.size === 0) rooms.delete(roomId);
        }
        socket.leave(roomId);
    };

    io.on("connection", (socket) => {
        const reply = (cb, payload) => {
            if (typeof cb === "function") cb(payload);
        };

        // Host: create a private room. Only the returned id can join it.
        socket.on("create-room", (payload, cb) => {
            if (socket.data.roomId) removeFromRoom(socket);
            const roomId = crypto.randomUUID();
            rooms.set(roomId, new Map([[socket.id, socket.data.user]]));
            socket.join(roomId);
            socket.data.roomId = roomId;
            reply(cb, { ok: true, roomId });
        });

        // Guest: join an existing room. Enforces existence, size and id shape.
        socket.on("join-room", (payload, cb) => {
            const roomId = payload?.roomId;
            if (typeof roomId !== "string" || !ROOM_ID_RE.test(roomId)) {
                return reply(cb, { ok: false, error: "INVALID_ROOM" });
            }
            const room = getRoom(roomId);
            if (!room) return reply(cb, { ok: false, error: "ROOM_NOT_FOUND" });
            if (room.size >= MAX_ROOM_SIZE) return reply(cb, { ok: false, error: "ROOM_FULL" });

            if (socket.data.roomId && socket.data.roomId !== roomId) removeFromRoom(socket);

            room.set(socket.id, socket.data.user);
            socket.join(roomId);
            socket.data.roomId = roomId;

            // Tell the existing participant(s) someone joined, and give the
            // newcomer the public info of everyone already in the room.
            socket.to(roomId).emit("peer-joined", { socketId: socket.id, user: socket.data.user });
            const peers = [...room.entries()]
                .filter(([id]) => id !== socket.id)
                .map(([, user]) => user);
            reply(cb, { ok: true, roomId, peers });
        });

        // Relay SDP / ICE to the other participant only. Membership is
        // re-checked so a socket can never signal into a room it is not in.
        socket.on("signal", (payload) => {
            const { type, data } = payload || {};
            const roomId = socket.data.roomId;
            if (!roomId) return;
            if (type !== "offer" && type !== "answer" && type !== "ice-candidate") return;
            const room = getRoom(roomId);
            if (!room || !room.has(socket.id)) return;
            socket.to(roomId).emit("signal", { from: socket.id, type, data });
        });

        // Optional call metadata (all validated, all relay-only).
        socket.on("media-state", (payload) => {
            const roomId = socket.data.roomId;
            if (!roomId || !getRoom(roomId)?.has(socket.id)) return;
            socket.to(roomId).emit("media-state", {
                socketId: socket.id,
                isAudioEnabled: !!payload?.isAudioEnabled,
                isVideoEnabled: !!payload?.isVideoEnabled,
            });
        });

        socket.on("hand-raise", (payload) => {
            const roomId = socket.data.roomId;
            if (!roomId || !getRoom(roomId)?.has(socket.id)) return;
            socket.to(roomId).emit("hand-raise", { socketId: socket.id, raised: !!payload?.raised });
        });

        socket.on("chat-message", (payload) => {
            const roomId = socket.data.roomId;
            if (!roomId || !getRoom(roomId)?.has(socket.id)) return;
            const text = payload?.text;
            if (typeof text !== "string" || !text.trim()) return;
            socket.to(roomId).emit("chat-message", {
                socketId: socket.id,
                text: text.slice(0, 2000),
                user: socket.data.user,
                sentAt: Date.now(),
            });
        });

        socket.on("leave-room", () => removeFromRoom(socket));
        socket.on("disconnect", () => removeFromRoom(socket));
    });

    return io;
}
