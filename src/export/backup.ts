import type { ExportBackupPayload } from "../types/models";

export function validateBackupPayload(raw: unknown): ExportBackupPayload {
  if (typeof raw !== "object" || raw === null) {
    throw new Error("Backup file is not a valid JSON object.");
  }
  const obj = raw as Record<string, unknown>;
  if (obj.app !== "xbookmarker" || obj.schemaVersion !== 1) {
    throw new Error("Unsupported or unrecognized XBookmarker backup format.");
  }
  if (!Array.isArray(obj.bookmarks) || !Array.isArray(obj.projects)) {
    throw new Error("Backup is missing bookmarks or projects arrays.");
  }
  return obj as unknown as ExportBackupPayload;
}

export function downloadTextFile(
  filename: string,
  content: string,
  mimeType: string = "text/plain;charset=utf-8"
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
