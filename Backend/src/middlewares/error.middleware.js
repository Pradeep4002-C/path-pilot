import { ApiError } from "../utils/ApiError.js";

export default function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error instanceof ApiError) {
    return res.status(error.statusCode).json({ message: error.message });
  }
  if (error.type === "entity.too.large") {
    return res.status(413).json({ message: "Request is too large" });
  }
  if (error.type === "encoding.unsupported") {
    return res.status(415).json({ message: "Unsupported request encoding" });
  }
  if (error.type === "entity.parse.failed" || error.name === "CastError") {
    return res.status(400).json({ message: "Invalid request data" });
  }
  if (error.name === "ValidationError") {
    return res.status(400).json({ message: "Invalid request data" });
  }
  console.error("Request failed:", req.method, error.name, error.code ?? "");
  return res.status(500).json({ message: "Something went wrong" });
}
