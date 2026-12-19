import { io } from "socket.io-client";
import { SOCKET_URL, socketUsesTicket } from "./config.js";
import { axiosInstance } from "./axios.js";

export const socket = io(SOCKET_URL, {
  withCredentials: !socketUsesTicket,
  auth: socketUsesTicket ? async (send) => {
    const engine = socket.io.engine;
    let ticket;
    try {
      const { data } = await axiosInstance.post("/auth/socket-ticket", undefined, { timeout: 5000 });
      if (typeof data?.ticket === "string") ticket = data.ticket;
    } catch {
      // The signaling service will reject this attempt and the call UI can retry.
    }
    if (socket.active && socket.io.engine === engine) send({ ticket });
  } : undefined,
  autoConnect: false,
  transports: ["websocket", "polling"],
  tryAllTransports: true,
  reconnection: true,
  reconnectionAttempts: 10,
  reconnectionDelay: 500,
});
