import type {
  Bookmark,
  CapturedBookmarkInput,
  ExportBackupPayload,
  Project,
  SyncMeta,
  UpsertBatchResult,
  UserSettings,
} from "../types/models";

export const DEFAULT_SETTINGS: UserSettings = {
  sprintSize: 10,
  queueOrder: "newest",
  theme: "dark",
};

export const DEFAULT_SYNC_META: SyncMeta = {
  lastSyncAddedCount: 0,
  lastSyncSeenCount: 0,
  totalCapturedEver: 0,
};

export interface AppSnapshot {
  bookmarks: Bookmark[];
  projects: Project[];
  settings: UserSettings;
  syncMeta: SyncMeta;
}

export interface StorageAdapter {
  getSnapshot(): Promise<AppSnapshot>;
  getAllBookmarks(): Promise<Bookmark[]>;
  getAllProjects(): Promise<Project[]>;
  getSettings(): Promise<UserSettings>;
  getSyncMeta(): Promise<SyncMeta>;
  upsertCapturedBookmarks(
    inputs: CapturedBookmarkInput[]
  ): Promise<UpsertBatchResult>;
  updateBookmark(
    id: string,
    patch: Partial<Omit<Bookmark, "id">>
  ): Promise<Bookmark | null>;
  restoreBookmark(snapshot: Bookmark): Promise<Bookmark>;
  deleteBookmark(id: string): Promise<void>;
  wakeExpiredSnoozed(nowIso?: string): Promise<number>;
  createProject(
    input: Pick<Project, "name" | "description" | "color"> & {
      isSample?: boolean;
    }
  ): Promise<Project>;
  updateProject(
    id: string,
    patch: Partial<Omit<Project, "id" | "createdAt">>
  ): Promise<Project | null>;
  deleteProject(id: string): Promise<void>;
  saveSettings(patch: Partial<UserSettings>): Promise<UserSettings>;
  exportBackup(): Promise<ExportBackupPayload>;
  importBackup(
    payload: ExportBackupPayload,
    mode: "merge" | "replace"
  ): Promise<{ bookmarksImported: number; projectsImported: number }>;
  clearSampleData(): Promise<{ bookmarksRemoved: number; projectsRemoved: number }>;
  clearAllData(): Promise<void>;
}
