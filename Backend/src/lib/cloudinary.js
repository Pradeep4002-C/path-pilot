import { v2 as cloudinary } from "cloudinary";

export function publicAvatarUrl(value) {
  const url = typeof value === "string" && URL.parse(value);
  return url && url.origin === "https://res.cloudinary.com" && !url.username && !url.password &&
    /^\/[^/]+\/image\/upload\//u.test(url.pathname) ? url.href : "";
}

export function avatarService() {
  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;
  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) return null;
  cloudinary.config({
    cloud_name: CLOUDINARY_CLOUD_NAME,
    api_key: CLOUDINARY_API_KEY,
    api_secret: CLOUDINARY_API_SECRET,
    secure: true,
  });
  return cloudinary;
}
