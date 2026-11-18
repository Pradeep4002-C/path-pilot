import { io } from "socket.io-client";

// Same origin as the REST API (see lib/axios.js). Ports must match because the
// httpOnly auth cookie is host-scoped, not port-scoped.
export const SOCKET_URL = "http://localhost:5000";

// A single shared signalling connection. It is created lazily (autoConnect
// false) and authenticated with the existing httpOnly `jwt` cookie, so the
// client never has to handle the token itself.
export const socket = io(SOCKET_URL, {
    withCredentials: true,
    autoConnect: false,
    transports: ["websocket", "polling"],
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 500,
});
