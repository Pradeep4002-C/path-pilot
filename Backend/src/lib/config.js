import dotenv from "dotenv";
import { fileURLToPath } from "node:url";

const localOrigins = [5173, 5174].flatMap((port) =>
  ["localhost", "127.0.0.1"].map((host) => `http://${host}:${port}`)
);

export const getAllowedOrigins = () =>
  process.env.CLIENT_ORIGINS?.split(",").map((origin) => origin.trim()).filter(Boolean) ||
  localOrigins;

export function loadConfig() {
  if (process.env.NODE_ENV !== "test") {
    dotenv.config({ path: fileURLToPath(new URL("../../.env", import.meta.url)) });
  }
  const port = Number(process.env.PORT ?? 5000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid PORT");
  if (!/^mongodb(?:\+srv)?:\/\//.test(process.env.MONGODB_URI ?? "")) {
    throw new Error("MONGODB_URI must be a MongoDB connection URI");
  }
  if (!process.env.JWT_SECRET?.trim()) throw new Error("JWT_SECRET is required");
  if (process.env.NODE_ENV === "production" && process.env.JWT_SECRET.length < 32) {
    throw new Error("JWT_SECRET must be at least 32 characters in production");
  }
  const origins = getAllowedOrigins();
  if (!origins.length || origins.some((origin) => {
    try {
      const url = new URL(origin);
      return !["https:", "http:"].includes(url.protocol) || url.origin !== origin;
    } catch {
      return true;
    }
  })) throw new Error("CLIENT_ORIGINS must contain complete HTTP(S) origins");
  const cloudKeys = ["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"];
  const configured = cloudKeys.filter((key) => process.env[key]?.trim());
  if (configured.length && configured.length !== cloudKeys.length) {
    throw new Error("Set all three Cloudinary variables or leave all three unset");
  }
  return { port, host: process.env.HOST || "127.0.0.1" };
}
