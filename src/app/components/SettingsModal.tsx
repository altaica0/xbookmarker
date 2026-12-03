import { useRef, useState } from "react";
import { Download, ShieldAlert, Trash2, Upload, X } from "lucide-react";
import { downloadTextFile, validateBackupPayload } from "../../export/backup";
import type {
  ExportBackupPayload,
  SyncMeta,
  ThemePreference,
  UserSettings,
} from "../../types/models";
import { formatRelativeTime } from "../utils/format";

interface SettingsModalProps {
  inExtension: boolean;
  xPermissionGranted: boolean;
  settings: UserSettings;
  syncMeta: SyncMeta;
  totalBookmarks: number;
  hasSampleData: boolean;
  onClose: () => void;
  onGrantPermission: () => Promise<boolean>;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onExportBackup: () => Promise<ExportBackupPayload>;
  onImportBackup: (
    payload: ExportBackupPayload,
    mode: "merge" | "replace"
  ) => Promise<unknown>;
  onClearSampleData: () => Promise<void>;
  onToast: (msg: string) => void;
}

export function SettingsModal({
  inExtension,
  xPermissionGranted,
  settings,
  syncMeta,
  totalBookmarks,
  hasSampleData,
  onClose,
  onGrantPermission,
  onUpdateSettings,
  onExportBackup,
  onImportBackup,
  onClearSampleData,
  onToast,
}: SettingsModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importMode, setImportMode] = useState<"merge" | "replace">("merge");

  const handleExport = async () => {
    const payload = await onExportBackup();
    const date = new Date().toISOString().slice(0, 10);
    downloadTextFile(
      `xbookmarker-backup-${date}.json`,
      JSON.stringify(payload, null, 2),
      "application/json;charset=utf-8"
    );
    onToast("Downloaded full JSON backup");
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = validateBackupPayload(JSON.parse(text));
      await onImportBackup(parsed, importMode);
      e.target.value = "";
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : "Could not read backup file."
      );
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center px-4 py-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === "Escape") onClose();
        }}
        className="w-full max-w-lg max-h-[88vh] flex flex-col rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#141418] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 shrink-0">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 space-y-5">
          {inExtension && !xPermissionGranted && (
            <section className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-amber-800 dark:text-amber-200">
                <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0" />
                <span>Grant read-only access to x.com to sync bookmarks.</span>
              </div>
              <button
                type="button"
                onClick={() => void onGrantPermission()}
                className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-semibold shrink-0 cursor-pointer"
              >
                Grant x.com Access
              </button>
            </section>
          )}

          {/* Appearance */}
          <section className="flex items-center justify-between gap-4">
            <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
              Appearance
            </div>
            <div className="inline-flex rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 p-0.5 text-xs">
              {(["dark", "light", "system"] as ThemePreference[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => onUpdateSettings({ theme: t })}
                  className={`px-2.5 py-1 rounded-md capitalize font-medium cursor-pointer ${
                    settings.theme === t
                      ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs"
                      : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </section>

          {/* Backup & Restore */}
          <section className="space-y-3 pt-4 border-t border-zinc-200 dark:border-zinc-800">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Backup & Restore
              </h3>
              <span className="text-[11px] text-zinc-500 tabular-nums">
                {totalBookmarks} bookmark{totalBookmarks === 1 ? "" : "s"}
                {syncMeta.lastSyncAt
                  ? ` · Last synced ${formatRelativeTime(syncMeta.lastSyncAt)}`
                  : ""}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleExport()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-semibold text-zinc-800 dark:text-zinc-200 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export Backup (.json)
              </button>

              <select
                value={importMode}
                onChange={(e) =>
                  setImportMode(e.target.value as "merge" | "replace")
                }
                aria-label="Import mode"
                className="px-2.5 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-xs text-zinc-700 dark:text-zinc-200 cursor-pointer"
              >
                <option value="merge">Merge with existing</option>
                <option value="replace">Replace all saved data</option>
              </select>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-semibold text-zinc-800 dark:text-zinc-200 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                Import JSON
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={(e) => void handleFileChange(e)}
                className="hidden"
              />
            </div>
            {importError && (
              <p className="text-xs text-rose-500">{importError}</p>
            )}
          </section>

          {hasSampleData && (
            <section className="pt-4 border-t border-zinc-200 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => void onClearSampleData()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-xs font-medium text-rose-600 dark:text-rose-300 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remove Sample Data
              </button>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
