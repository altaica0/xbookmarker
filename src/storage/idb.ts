import type {
  Bookmark,
  CapturedBookmarkInput,
  ExportBackupPayload,
  Project,
  SyncMeta,
  UpsertBatchResult,
  UserSettings,
} from "../types/models";
import {
  DEFAULT_SETTINGS,
  DEFAULT_SYNC_META,
  type AppSnapshot,
  type StorageAdapter,
} from "./adapter";

const DB_NAME = "xbookmarker_v1";
const DB_VERSION = 1;
const STORE_BOOKMARKS = "bookmarks";
const STORE_PROJECTS = "projects";
const STORE_META = "meta";

function reqToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB request error"));
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("IndexedDB transaction error"));
    tx.onabort = () => reject(tx.error ?? new Error("IndexedDB transaction aborted"));
  });
}

function generateId(prefix: string): string {
  const rand =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

function normalizeSettings(raw?: Partial<UserSettings>): UserSettings {
  return {
    sprintSize: raw?.sprintSize ?? DEFAULT_SETTINGS.sprintSize,
    queueOrder: raw?.queueOrder ?? DEFAULT_SETTINGS.queueOrder,
    theme: raw?.theme ?? DEFAULT_SETTINGS.theme,
  };
}

export class IndexedDbStorageAdapter implements StorageAdapter {
  private dbPromise: Promise<IDBDatabase> | null = null;
  private readonly dbName: string;

  constructor(dbName: string = DB_NAME) {
    this.dbName = dbName;
  }

  private openDb(): Promise<IDBDatabase> {
    if (!this.dbPromise) {
      this.dbPromise = new Promise((resolve, reject) => {
        const request = indexedDB.open(this.dbName, DB_VERSION);
        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains(STORE_BOOKMARKS)) {
            const store = db.createObjectStore(STORE_BOOKMARKS, {
              keyPath: "id",
            });
            store.createIndex("status", "status", { unique: false });
            store.createIndex("sortIndex", "sortIndex", { unique: false });
          }
          if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
            db.createObjectStore(STORE_PROJECTS, { keyPath: "id" });
          }
          if (!db.objectStoreNames.contains(STORE_META)) {
            db.createObjectStore(STORE_META, { keyPath: "key" });
          }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () =>
          reject(request.error ?? new Error("Failed to open IndexedDB"));
      });
    }
    return this.dbPromise;
  }

  async getAllBookmarks(): Promise<Bookmark[]> {
    const db = await this.openDb();
    const tx = db.transaction(STORE_BOOKMARKS, "readonly");
    const items = await reqToPromise(
      tx.objectStore(STORE_BOOKMARKS).getAll() as IDBRequest<Bookmark[]>
    );
    return items.sort((a, b) => compareSortIndexDesc(a, b));
  }

  async getAllProjects(): Promise<Project[]> {
    const db = await this.openDb();
    const tx = db.transaction(STORE_PROJECTS, "readonly");
    const items = await reqToPromise(
      tx.objectStore(STORE_PROJECTS).getAll() as IDBRequest<Project[]>
    );
    return items.sort((a, b) => a.name.localeCompare(b.name));
  }

  async getSettings(): Promise<UserSettings> {
    const db = await this.openDb();
    const tx = db.transaction(STORE_META, "readonly");
    const record = await reqToPromise(
      tx.objectStore(STORE_META).get("settings") as IDBRequest<
        { key: string; value: Partial<UserSettings> } | undefined
      >
    );
    return normalizeSettings(record?.value);
  }

  async getSyncMeta(): Promise<SyncMeta> {
    const db = await this.openDb();
    const tx = db.transaction(STORE_META, "readonly");
    const record = await reqToPromise(
      tx.objectStore(STORE_META).get("syncMeta") as IDBRequest<
        { key: string; value: Partial<SyncMeta> } | undefined
      >
    );
    return { ...DEFAULT_SYNC_META, ...(record?.value ?? {}) };
  }

  async getSnapshot(): Promise<AppSnapshot> {
    await this.wakeExpiredSnoozed();
    const [bookmarks, projects, settings, syncMeta] = await Promise.all([
      this.getAllBookmarks(),
      this.getAllProjects(),
      this.getSettings(),
      this.getSyncMeta(),
    ]);
    return { bookmarks, projects, settings, syncMeta };
  }

  async upsertCapturedBookmarks(
    inputs: CapturedBookmarkInput[]
  ): Promise<UpsertBatchResult> {
    const db = await this.openDb();
    const now = new Date().toISOString();
    const tx = db.transaction([STORE_BOOKMARKS, STORE_META], "readwrite");
    const bookmarkStore = tx.objectStore(STORE_BOOKMARKS);
    const metaStore = tx.objectStore(STORE_META);

    const existingList = await reqToPromise(
      bookmarkStore.getAll() as IDBRequest<Bookmark[]>
    );
    const existingById = new Map<string, Bookmark>();
    for (const item of existingList) {
      existingById.set(item.id, item);
    }

    const metaRecord = await reqToPromise(
      metaStore.get("syncMeta") as IDBRequest<
        { key: string; value: Partial<SyncMeta> } | undefined
      >
    );
    const prevMeta: SyncMeta = {
      ...DEFAULT_SYNC_META,
      ...(metaRecord?.value ?? {}),
    };

    let added = 0;
    let updated = 0;

    for (const input of inputs) {
      const existing = existingById.get(input.id);
      if (!existing) {
        const fresh: Bookmark = {
          ...input,
          capturedAt: now,
          status: "inbox",
          projectIds: [],
          note: "",
          tags: [],
          updatedAt: now,
        };
        bookmarkStore.put(fresh);
        existingById.set(fresh.id, fresh);
        added += 1;
      } else {
        // Never clobber user triage state, notes, projects, or tags on re-sync!
        const merged: Bookmark = {
          ...existing,
          url: input.url || existing.url,
          authorName: input.authorName || existing.authorName,
          authorHandle: input.authorHandle || existing.authorHandle,
          authorAvatarUrl: input.authorAvatarUrl ?? existing.authorAvatarUrl,
          authorVerified: input.authorVerified ?? existing.authorVerified,
          repostedByHandle: input.repostedByHandle ?? existing.repostedByHandle,
          text:
            input.text.length >= existing.text.length
              ? input.text
              : existing.text,
          sortIndex: input.sortIndex || existing.sortIndex,
          media: input.media.length > 0 ? input.media : existing.media,
          links: input.links.length > 0 ? input.links : existing.links,
          quotedTweet: input.quotedTweet ?? existing.quotedTweet,
          article: input.article ?? existing.article,
          metrics: input.metrics ?? existing.metrics,
          hashtags:
            input.hashtags.length > 0 ? input.hashtags : existing.hashtags,
          isLongNote: input.isLongNote ?? existing.isLongNote,
          contentKind: input.contentKind || existing.contentKind,
          isSample: input.isSample ? existing.isSample : false,
        };
        bookmarkStore.put(merged);
        existingById.set(merged.id, merged);
        updated += 1;
      }
    }

    const realCapture = inputs.some((item) => !item.isSample);
    if (realCapture || inputs.length > 0) {
      const nextMeta: SyncMeta = {
        lastSyncAt: realCapture ? now : prevMeta.lastSyncAt,
        lastSyncAddedCount: added,
        lastSyncSeenCount: inputs.length,
        totalCapturedEver:
          prevMeta.totalCapturedEver + (realCapture ? added : 0),
      };
      metaStore.put({ key: "syncMeta", value: nextMeta });
    }

    await txDone(tx);

    let totalInbox = 0;
    for (const item of existingById.values()) {
      if (item.status === "inbox") totalInbox += 1;
    }

    return {
      added,
      updated,
      totalInbox,
      totalBookmarks: existingById.size,
    };
  }

  async updateBookmark(
    id: string,
    patch: Partial<Omit<Bookmark, "id">>
  ): Promise<Bookmark | null> {
    const db = await this.openDb();
    const tx = db.transaction(STORE_BOOKMARKS, "readwrite");
    const store = tx.objectStore(STORE_BOOKMARKS);
    const existing = await reqToPromise(
      store.get(id) as IDBRequest<Bookmark | undefined>
    );
    if (!existing) {
      await txDone(tx);
      return null;
    }

    const updated: Bookmark = {
      ...existing,
      ...patch,
      id: existing.id,
      updatedAt: new Date().toISOString(),
    };
    store.put(updated);
    await txDone(tx);
    return updated;
  }

  async restoreBookmark(snapshot: Bookmark): Promise<Bookmark> {
    const db = await this.openDb();
    const tx = db.transaction(STORE_BOOKMARKS, "readwrite");
    tx.objectStore(STORE_BOOKMARKS).put(snapshot);
    await txDone(tx);
    return snapshot;
  }

  async deleteBookmark(id: string): Promise<void> {
    const db = await this.openDb();
    const tx = db.transaction(STORE_BOOKMARKS, "readwrite");
    tx.objectStore(STORE_BOOKMARKS).delete(id);
    await txDone(tx);
  }

  async wakeExpiredSnoozed(nowIso?: string): Promise<number> {
    const db = await this.openDb();
    const now = nowIso ? Date.parse(nowIso) : Date.now();
    const tx = db.transaction(STORE_BOOKMARKS, "readwrite");
    const store = tx.objectStore(STORE_BOOKMARKS);
    const all = await reqToPromise(store.getAll() as IDBRequest<Bookmark[]>);
    let woken = 0;

    for (const item of all) {
      if (
        item.status === "snoozed" &&
        item.snoozedUntil &&
        Date.parse(item.snoozedUntil) <= now
      ) {
        store.put({
          ...item,
          status: "inbox",
          snoozedUntil: undefined,
          updatedAt: new Date(now).toISOString(),
        });
        woken += 1;
      }
    }

    await txDone(tx);
    return woken;
  }

  async createProject(
    input: Pick<Project, "name" | "description" | "color"> & {
      isSample?: boolean;
    }
  ): Promise<Project> {
    const db = await this.openDb();
    const now = new Date().toISOString();
    const project: Project = {
      id: generateId("proj"),
      name: input.name.trim(),
      description: input.description.trim(),
      color: input.color,
      archived: false,
      isSample: input.isSample,
      createdAt: now,
      updatedAt: now,
    };
    const tx = db.transaction(STORE_PROJECTS, "readwrite");
    tx.objectStore(STORE_PROJECTS).put(project);
    await txDone(tx);
    return project;
  }

  async updateProject(
    id: string,
    patch: Partial<Omit<Project, "id" | "createdAt">>
  ): Promise<Project | null> {
    const db = await this.openDb();
    const tx = db.transaction(STORE_PROJECTS, "readwrite");
    const store = tx.objectStore(STORE_PROJECTS);
    const existing = await reqToPromise(
      store.get(id) as IDBRequest<Project | undefined>
    );
    if (!existing) {
      await txDone(tx);
      return null;
    }
    const updated: Project = {
      ...existing,
      ...patch,
      id: existing.id,
      createdAt: existing.createdAt,
      updatedAt: new Date().toISOString(),
    };
    store.put(updated);
    await txDone(tx);
    return updated;
  }

  async deleteProject(id: string): Promise<void> {
    const db = await this.openDb();
    const tx = db.transaction([STORE_PROJECTS, STORE_BOOKMARKS], "readwrite");
    tx.objectStore(STORE_PROJECTS).delete(id);
    const bookmarkStore = tx.objectStore(STORE_BOOKMARKS);
    const all = await reqToPromise(
      bookmarkStore.getAll() as IDBRequest<Bookmark[]>
    );
    const now = new Date().toISOString();
    for (const item of all) {
      if (item.projectIds.includes(id)) {
        bookmarkStore.put({
          ...item,
          projectIds: item.projectIds.filter((pid) => pid !== id),
          updatedAt: now,
        });
      }
    }
    await txDone(tx);
  }

  async saveSettings(patch: Partial<UserSettings>): Promise<UserSettings> {
    const current = await this.getSettings();
    const next: UserSettings = { ...current, ...patch };
    const db = await this.openDb();
    const tx = db.transaction(STORE_META, "readwrite");
    tx.objectStore(STORE_META).put({ key: "settings", value: next });
    await txDone(tx);
    return next;
  }

  async exportBackup(): Promise<ExportBackupPayload> {
    const snapshot = await this.getSnapshot();
    return {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      app: "xbookmarker",
      bookmarks: snapshot.bookmarks,
      projects: snapshot.projects,
      settings: snapshot.settings,
      syncMeta: snapshot.syncMeta,
    };
  }

  async importBackup(
    payload: ExportBackupPayload,
    mode: "merge" | "replace"
  ): Promise<{ bookmarksImported: number; projectsImported: number }> {
    const db = await this.openDb();
    const tx = db.transaction(
      [STORE_BOOKMARKS, STORE_PROJECTS, STORE_META],
      "readwrite"
    );
    const bookmarkStore = tx.objectStore(STORE_BOOKMARKS);
    const projectStore = tx.objectStore(STORE_PROJECTS);
    const metaStore = tx.objectStore(STORE_META);

    if (mode === "replace") {
      bookmarkStore.clear();
      projectStore.clear();
    }

    for (const project of payload.projects) {
      projectStore.put(project);
    }

    for (const bookmark of payload.bookmarks) {
      bookmarkStore.put(bookmark);
    }

    if (payload.settings) {
      metaStore.put({
        key: "settings",
        value: normalizeSettings(payload.settings),
      });
    }

    if (payload.syncMeta) {
      metaStore.put({
        key: "syncMeta",
        value: { ...DEFAULT_SYNC_META, ...payload.syncMeta },
      });
    }

    await txDone(tx);
    return {
      bookmarksImported: payload.bookmarks.length,
      projectsImported: payload.projects.length,
    };
  }

  async clearSampleData(): Promise<{
    bookmarksRemoved: number;
    projectsRemoved: number;
  }> {
    const db = await this.openDb();
    const tx = db.transaction([STORE_BOOKMARKS, STORE_PROJECTS], "readwrite");
    const bookmarkStore = tx.objectStore(STORE_BOOKMARKS);
    const projectStore = tx.objectStore(STORE_PROJECTS);

    const [bookmarks, projects] = await Promise.all([
      reqToPromise(bookmarkStore.getAll() as IDBRequest<Bookmark[]>),
      reqToPromise(projectStore.getAll() as IDBRequest<Project[]>),
    ]);

    const sampleProjectIds = new Set<string>();
    let projectsRemoved = 0;
    for (const p of projects) {
      if (p.isSample) {
        sampleProjectIds.add(p.id);
        projectStore.delete(p.id);
        projectsRemoved += 1;
      }
    }

    let bookmarksRemoved = 0;
    for (const b of bookmarks) {
      if (b.isSample) {
        bookmarkStore.delete(b.id);
        bookmarksRemoved += 1;
      } else if (b.projectIds.some((pid) => sampleProjectIds.has(pid))) {
        bookmarkStore.put({
          ...b,
          projectIds: b.projectIds.filter((pid) => !sampleProjectIds.has(pid)),
        });
      }
    }

    await txDone(tx);
    return { bookmarksRemoved, projectsRemoved };
  }

  async clearAllData(): Promise<void> {
    const db = await this.openDb();
    const tx = db.transaction(
      [STORE_BOOKMARKS, STORE_PROJECTS, STORE_META],
      "readwrite"
    );
    tx.objectStore(STORE_BOOKMARKS).clear();
    tx.objectStore(STORE_PROJECTS).clear();
    tx.objectStore(STORE_META).clear();
    await txDone(tx);
  }
}

export function compareSortIndexDesc(a: Bookmark, b: Bookmark): number {
  const ai = a.sortIndex || "";
  const bi = b.sortIndex || "";
  if (ai.length !== bi.length) {
    return bi.length - ai.length;
  }
  if (ai !== bi) {
    return bi.localeCompare(ai);
  }
  return b.capturedAt.localeCompare(a.capturedAt);
}

export const storage: StorageAdapter = new IndexedDbStorageAdapter();
