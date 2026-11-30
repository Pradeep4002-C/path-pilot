const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });

export function avatarInitials(name) {
  const words = (name ?? "").trim().split(/\s+/u);
  return words.map((word) => {
    const letters = word.replace(/^[^\p{L}\p{N}]+/u, "");
    return graphemes.segment(letters)[Symbol.iterator]().next().value?.segment ?? "";
  }).filter(Boolean).slice(0, 2).join("").toLocaleUpperCase() || "?";
}

export function avatarPhoto(value) {
  if (typeof value !== "string" || !value) return "";
  try {
    const url = new URL(value);
    return url.origin === "https://res.cloudinary.com" && !url.username && !url.password &&
      /^\/[^/]+\/image\/upload\//u.test(url.pathname) ? url.href : "";
  } catch {
    return "";
  }
}
