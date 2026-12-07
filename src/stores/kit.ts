// Saved business: the name and closing line the user chose to keep. Stays in this browser.
export interface Kit {
  name: string;
  line?: string;
  color?: string;
}
const KEY = "takt.kit.v1";
export function loadKit(): Kit | null {
  try {
    const k = JSON.parse(localStorage.getItem(KEY) ?? "null") as Kit | null;
    return k && typeof k.name === "string" && k.name.trim() ? k : null;
  } catch {
    return null;
  }
}
export function saveKit(k: Kit | null) {
  try {
    if (k) localStorage.setItem(KEY, JSON.stringify(k));
    else localStorage.removeItem(KEY);
  } catch {
    /* storage unavailable */
  }
}
