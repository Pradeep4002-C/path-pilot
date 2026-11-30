import dotenv from "dotenv";
import { fileURLToPath } from "node:url";

const localOrigins = ["http://127.0.0.1:5176"];

export const getAllowedOrigins = () =>
  process.env.CLIENT_ORIGINS?.split(",").map((origin) => origin.trim()).filter(Boolean) ||
  localOrigins;

function validateDatabaseUri(value) {
  if (!/^mongodb(?:\+srv)?:\/\//.test(value ?? "")) {
    throw new Error("MONGODB_URI must be a MongoDB connection URI");
  }
  if (!value.startsWith("mongodb+srv:")) return;
  let uri, username, password;
  try {
    uri = new URL(value);
    username = decodeURIComponent(uri.username);
    password = decodeURIComponent(uri.password);
  } catch {
    throw new Error("MONGODB_URI is malformed. Check URI encoding in the backend environment.");
  }
  if (!uri.hostname.endsWith(".mongodb.net")) return;
  if (!username || !password || /^<.*>$/.test(username) || /^<.*>$/.test(password)) {
    throw new Error("Set the Atlas database-user credentials in MONGODB_URI.");
  }
  if (uri.pathname !== "/pathpilot") {
    throw new Error("Set the Atlas database path to /pathpilot in MONGODB_URI.");
  }
  for (const [name, option] of uri.searchParams) {
    const key = name.toLowerCase();
    if ((["ssl", "tls"].includes(key) && option.toLowerCase() === "false") ||
        (["tlsinsecure", "tlsallowinvalidcertificates", "tlsallowinvalidhostnames"].includes(key) &&
          option.toLowerCase() === "true")) {
      throw new Error("Keep TLS and certificate verification enabled for Atlas.");
    }
  }
}

export function loadConfig() {
  if (process.env.NODE_ENV !== "test") {
    dotenv.config({ path: fileURLToPath(new URL("../../.env", import.meta.url)) });
  }
  const port = Number(process.env.PORT ?? 5031);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid PORT");
  validateDatabaseUri(process.env.MONGODB_URI);
  if (!process.env.JWT_SECRET?.trim()) throw new Error("JWT_SECRET is required");
  if (process.env.NODE_ENV === "production" && process.env.JWT_SECRET.length < 32) {
    throw new Error("JWT_SECRET must be at least 32 characters in production");
  }
  const origins = getAllowedOrigins();
  if (process.env.NODE_ENV === "production" && (
    !process.env.CLIENT_ORIGINS?.trim() || origins.some((origin) => !origin.startsWith("https://"))
  )) throw new Error("Set CLIENT_ORIGINS to explicit HTTPS origins in production");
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
