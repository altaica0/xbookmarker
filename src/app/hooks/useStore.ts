import { useCallback, useEffect, useState } from "react";
import {
  getBrowserApi,
  hasXHostPermissions,
  isExtensionContext,
  requestXHostPermissions,
  sendExtensionMessage,
} from "../../extension/browserApi";
import {
  DEFAULT_SETTINGS,
  DEFAULT_SYNC_META,
} from "../../storage/adapter";
import { storage } from "../../storage/idb";
import { seedSampleWorkspace } from "../../storage/sampleData";
import type {
  Bookmark,
  BookmarkStatus,
  ExportBackupPayload,
  Project,
  ProjectColorKey,
  ProjectLane,
  RuntimeMessage,
  SyncMeta,
  UserSettings,
} from "../../types/models";

export interface UndoEntry {
  id: string;
  label: string;
  previous: Bookmark;
}

export interface SprintStats {
  cleared: number;
  done: number;
  project: number;
  reference: number;
  snoozed: number;
  discarded: number;
}

const EMPTY_SPRINT: SprintStats = {
  cleared: 0,
  done: 0,
  project: 0,
  reference: 0,
  snoozed: 0,
  discarded: 0,
};

export function useStore() {
  const [loading, setLoading] = useState(true);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [syncMeta, setSyncMeta] = useState<SyncMeta>(DEFAULT_SYNC_META);
  const [xPermissionGranted, setXPermissionGranted] = useState<boolean>(true);
  const [undoEntry, setUndoEntry] = useState<UndoEntry | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [sprintStats, setSprintStats] = useState<SprintStats>(EMPTY_SPRINT);

  const inExtension = isExtensionContext();

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (!undoEntry) return;
    const t = window.setTimeout(() => setUndoEntry(null), 7000);
    return () => window.clearTimeout(t);
  }, [undoEntry]);

  const refresh = useCallback(async () => {
    const snap = await storage.getSnapshot();
    setBookmarks(snap.bookmarks);
    setProjects(snap.projects);
    setSettings(snap.settings);
    setSyncMeta(snap.syncMeta);
    setLoading(false);
  }, []);

  const notifyBackgroundBadge = useCallback(async () => {
    if (!inExtension) return;
    const all = await storage.getAllBookmarks();
    const totalInbox = all.filter((b) => b.status === "inbox").length;
    await sendExtensionMessage({
      type: "XBOOKMARKER_DATA_CHANGED",
      summary: {
        added: 0,
        updated: 0,
        totalInbox,
        totalBookmarks: all.length,
      },
    });
  }, [inExtension]);

  useEffect(() => {
    void refresh();
    if (inExtension) {
      void hasXHostPermissions().then(setXPermissionGranted);
    }
  }, [refresh, inExtension]);

  // Live refresh when background script captures new X bookmarks
  useEffect(() => {
    const api = getBrowserApi();
    if (!api) return;
    const listener = (message: RuntimeMessage) => {
      if (message.type === "XBOOKMARKER_DATA_CHANGED") {
        void refresh();
        if (message.summary && message.summary.added > 0) {
          showToast(
            `Synced ${message.summary.added} new bookmark${message.summary.added === 1 ? "" : "s"} from X`
          );
        }
      }
    };
    api.runtime.onMessage.addListener(listener);
    return () => api.runtime.onMessage.removeListener(listener);
  }, [refresh, showToast]);

  // Apply dark/light theme class
  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark =
        settings.theme === "dark" ||
        (settings.theme === "system" && media.matches);
      root.classList.toggle("dark", dark);
    };
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [settings.theme]);

  const grantXPermission = useCallback(async () => {
    const granted = await requestXHostPermissions();
    setXPermissionGranted(granted);
    if (granted) {
      showToast("Read-only access to x.com granted");
    }
    return granted;
  }, [showToast]);

  const triageBookmark = useCallback(
    async (
      id: string,
      status: BookmarkStatus,
      options?: {
        snoozedUntil?: string;
        recordSprint?: boolean;
        undoLabel?: string;
      }
    ) => {
      const prev = bookmarks.find((b) => b.id === id);
      if (!prev) return;

      const patch: Partial<Bookmark> = {
        status,
        snoozedUntil: status === "snoozed" ? options?.snoozedUntil : undefined,
        triagedAt: status === "inbox" ? prev.triagedAt : new Date().toISOString(),
      };

      const updated = await storage.updateBookmark(id, patch);
      if (!updated) return;

      setBookmarks((curr) =>
        curr.map((b) =>
          b.id === id ? { ...b, ...patch, updatedAt: updated.updatedAt } : b
        )
      );
      setUndoEntry({
        id: `${id}_${Date.now()}`,
        label:
          options?.undoLabel ??
          (status === "done"
            ? "Marked Done"
            : status === "reference"
              ? "Saved to References"
              : status === "snoozed"
                ? "Snoozed bookmark"
                : status === "discarded"
                  ? "Discarded bookmark"
                  : "Returned to Queue"),
        previous: prev,
      });

      if (options?.recordSprint && prev.status === "inbox" && status !== "inbox") {
        setSprintStats((s) => ({
          ...s,
          cleared: s.cleared + 1,
          done: s.done + (status === "done" ? 1 : 0),
          reference: s.reference + (status === "reference" ? 1 : 0),
          snoozed: s.snoozed + (status === "snoozed" ? 1 : 0),
          discarded: s.discarded + (status === "discarded" ? 1 : 0),
        }));
      }

      void notifyBackgroundBadge();
    },
    [bookmarks, notifyBackgroundBadge]
  );

  const assignProjects = useCallback(
    async (
      id: string,
      projectIds: string[],
      lane?: ProjectLane,
      options?: {
        clearFromInbox?: boolean;
        clearFromReference?: boolean;
        recordSprint?: boolean;
      }
    ) => {
      const prev = bookmarks.find((b) => b.id === id);
      if (!prev) return;

      const shouldClearFromInbox =
        Boolean(options?.clearFromInbox) &&
        prev.status === "inbox" &&
        projectIds.length > 0;
      const shouldClearFromReference =
        Boolean(options?.clearFromReference) &&
        prev.status === "reference" &&
        projectIds.length > 0;
      const shouldClear = shouldClearFromInbox || shouldClearFromReference;

      const patch: Partial<Bookmark> = {
        projectIds,
        projectLane: lane ?? prev.projectLane ?? "to-try",
        ...(shouldClear
          ? { status: "done" as BookmarkStatus, triagedAt: new Date().toISOString() }
          : {}),
      };

      const updated = await storage.updateBookmark(id, patch);
      if (!updated) return;

      setBookmarks((curr) =>
        curr.map((b) =>
          b.id === id ? { ...b, ...patch, updatedAt: updated.updatedAt } : b
        )
      );

      const firstProject = projects.find((p) => p.id === projectIds[0]);
      setUndoEntry({
        id: `${id}_${Date.now()}`,
        label:
          projectIds.length > 0
            ? `${shouldClearFromReference ? "Moved" : "Linked"} to ${firstProject?.name ?? "project"}${projectIds.length > 1 ? ` +${projectIds.length - 1}` : ""}`
            : "Removed project links",
        previous: prev,
      });

      if (shouldClearFromInbox && options?.recordSprint) {
        setSprintStats((s) => ({
          ...s,
          cleared: s.cleared + 1,
          project: s.project + 1,
        }));
      }

      void notifyBackgroundBadge();
    },
    [bookmarks, projects, notifyBackgroundBadge]
  );

  const updateBookmarkNote = useCallback(async (id: string, note: string) => {
    setBookmarks((curr) =>
      curr.map((b) => (b.id === id ? { ...b, note } : b))
    );
    const updated = await storage.updateBookmark(id, { note });
    if (!updated) return;
    setBookmarks((curr) =>
      curr.map((b) =>
        b.id === id ? { ...b, note, updatedAt: updated.updatedAt } : b
      )
    );
  }, []);

  const updateBookmarkLane = useCallback(
    async (id: string, projectLane: ProjectLane) => {
      const updated = await storage.updateBookmark(id, { projectLane });
      if (!updated) return;
      setBookmarks((curr) => curr.map((b) => (b.id === id ? updated : b)));
    },
    []
  );

  const updateBookmarkTags = useCallback(async (id: string, tags: string[]) => {
    const updated = await storage.updateBookmark(id, { tags });
    if (!updated) return;
    setBookmarks((curr) => curr.map((b) => (b.id === id ? updated : b)));
  }, []);

  const undoLastAction = useCallback(async () => {
    if (!undoEntry) return;
    const restored = await storage.restoreBookmark(undoEntry.previous);
    setBookmarks((curr) =>
      curr.map((b) => (b.id === restored.id ? restored : b))
    );
    setUndoEntry(null);
    showToast("Undid last action");
    void notifyBackgroundBadge();
  }, [undoEntry, showToast, notifyBackgroundBadge]);

  const createProject = useCallback(
    async (input: { name: string; description: string; color: ProjectColorKey }) => {
      const created = await storage.createProject(input);
      setProjects((curr) =>
        [...curr, created].sort((a, b) => a.name.localeCompare(b.name))
      );
      showToast(`Created project "${created.name}"`);
      return created;
    },
    [showToast]
  );

  const updateProject = useCallback(
    async (
      id: string,
      patch: Partial<Pick<Project, "name" | "description" | "color" | "archived">>
    ) => {
      const updated = await storage.updateProject(id, patch);
      if (!updated) return null;
      setProjects((curr) =>
        curr
          .map((p) => (p.id === id ? updated : p))
          .sort((a, b) => a.name.localeCompare(b.name))
      );
      return updated;
    },
    []
  );

  const deleteProject = useCallback(
    async (id: string) => {
      await storage.deleteProject(id);
      await refresh();
      showToast("Deleted project");
    },
    [refresh, showToast]
  );

  const updateSettings = useCallback(async (patch: Partial<UserSettings>) => {
    const next = await storage.saveSettings(patch);
    setSettings(next);
  }, []);

  const loadSampleData = useCallback(async () => {
    await seedSampleWorkspace(storage);
    await refresh();
    void notifyBackgroundBadge();
    showToast("Loaded 6 sample bookmarks and 3 sample projects");
  }, [refresh, notifyBackgroundBadge, showToast]);

  const clearSampleData = useCallback(async () => {
    const res = await storage.clearSampleData();
    await refresh();
    void notifyBackgroundBadge();
    showToast(
      `Removed ${res.bookmarksRemoved} sample bookmark${res.bookmarksRemoved === 1 ? "" : "s"}`
    );
  }, [refresh, notifyBackgroundBadge, showToast]);

  const exportBackup = useCallback(async () => {
    return storage.exportBackup();
  }, []);

  const importBackup = useCallback(
    async (payload: ExportBackupPayload, mode: "merge" | "replace") => {
      const res = await storage.importBackup(payload, mode);
      await refresh();
      void notifyBackgroundBadge();
      showToast(
        `Imported ${res.bookmarksImported} bookmarks and ${res.projectsImported} projects`
      );
      return res;
    },
    [refresh, notifyBackgroundBadge, showToast]
  );

  const resetSprint = useCallback(() => {
    setSprintStats(EMPTY_SPRINT);
  }, []);

  return {
    loading,
    inExtension,
    bookmarks,
    projects,
    settings,
    syncMeta,
    xPermissionGranted,
    undoEntry,
    toast,
    sprintStats,
    showToast,
    refresh,
    grantXPermission,
    triageBookmark,
    assignProjects,
    updateBookmarkNote,
    updateBookmarkLane,
    updateBookmarkTags,
    undoLastAction,
    createProject,
    updateProject,
    deleteProject,
    updateSettings,
    loadSampleData,
    clearSampleData,
    exportBackup,
    importBackup,
    resetSprint,
  };
}
