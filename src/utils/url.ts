/**
 * Returns a normalized http(s) URL string, or undefined for missing,
 * malformed, or non-HTTP(S) schemes (such as javascript:, data:, or card:).
 */
export function sanitizeHttpUrl(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.href;
    }
  } catch {
    // Malformed URL
  }
  return undefined;
}
