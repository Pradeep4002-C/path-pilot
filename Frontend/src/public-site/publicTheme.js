const storageKey = "pathpilot-theme";

export function readThemePreference() {
  try {
    const saved = window.localStorage.getItem(storageKey);
    if (saved === "light" || saved === "lemonade") return "light";
    if (saved === "dark" || saved === "dracula") return "dark";
  } catch {
    // A restricted browser can still change theme for the current visit.
  }
  return null;
}

export function saveThemePreference(value) {
  try {
    window.localStorage.setItem(storageKey, value);
  } catch {
    // Persistence is optional when browser storage is unavailable.
  }
}

export function policyDestination(value) {
  if (!value?.trim()) return undefined;
  const destination = value.trim();
  if (destination.startsWith("/") && !/^[/][\\/]/.test(destination)) return destination;
  try {
    const url = new URL(destination);
    if (["https:", "http:"].includes(url.protocol) && !url.username && !url.password) return url.href;
  } catch {
    return undefined;
  }
  return undefined;
}
