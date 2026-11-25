const localBackend = `${window.location.protocol}//${window.location.hostname}:5000`;

export const API_URL = import.meta.env.VITE_API_URL || `${localBackend}/api`;
export const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || new URL(API_URL, window.location.origin).origin;

export function getIceServers() {
  const defaults = [{ urls: ["stun:stun1.l.google.com:19302", "stun:stun2.l.google.com:19302"] }];
  try {
    const urls = JSON.parse(import.meta.env.VITE_ICE_SERVERS || "[]");
    return Array.isArray(urls) && urls.length ? urls : defaults;
  } catch {
    return defaults;
  }
}
