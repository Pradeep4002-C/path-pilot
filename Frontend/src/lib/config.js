const { origin, protocol, hostname } = window.location;
export const localPreview = ["127.0.0.1", "localhost", "[::1]"].includes(hostname);
const localBackend = `${protocol}//${hostname}:5031`;

export const API_URL = import.meta.env.VITE_API_URL || (localPreview ? `${localBackend}/api` : "/api");
export const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || new URL(API_URL, origin).origin;
export const socketUsesTicket = new URL(API_URL, origin).origin === origin &&
  new URL(SOCKET_URL, origin).origin !== origin;

export function getIceServers() {
  const defaults = [{ urls: ["stun:stun1.l.google.com:19302", "stun:stun2.l.google.com:19302"] }];
  try {
    const urls = JSON.parse(import.meta.env.VITE_ICE_SERVERS || "[]");
    return Array.isArray(urls) && urls.length ? urls : defaults;
  } catch {
    return defaults;
  }
}
