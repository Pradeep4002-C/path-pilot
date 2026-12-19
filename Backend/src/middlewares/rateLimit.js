export function rateLimit(maxRequests, windowMs, keyFor = (req) => req.pathPilotClientIp || req.ip) {
  const counters = new Map();
  let resetAt = 0;
  return (req, res, next) => {
    const now = Date.now();
    if (now >= resetAt) {
      counters.clear();
      resetAt = now + windowMs;
    }
    const client = String(keyFor(req));
    const key = counters.has(client) || counters.size < 10000 ? client : "";
    const count = (counters.get(key) ?? 0) + 1;
    counters.set(key, count);
    if (count > maxRequests) {
      res.set("Retry-After", String(Math.ceil((resetAt - now) / 1000)));
      return res.status(429).json({ message: "Too many requests. Try again later." });
    }
    next();
  };
}
