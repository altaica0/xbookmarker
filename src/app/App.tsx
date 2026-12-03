import { useEffect, useMemo, useState } from "react";
import { RotateCcw, ShieldAlert } from "lucide-react";
import { openXBookmarksPage } from "../extension/browserApi";
import type { Project } from "../types/models";
import { CollectionView } from "./components/CollectionView";
import { CommandSearchModal } from "./components/CommandSearchModal";
import { ProjectFormModal } from "./components/ProjectFormModal";
import { ProjectSpaceView } from "./components/ProjectSpaceView";
import { SettingsModal } from "./components/SettingsModal";
import { ShortcutHelpModal } from "./components/ShortcutHelpModal";
import { type ActiveRoute, Sidebar } from "./components/Sidebar";
import { TriageView } from "./components/TriageView";
import { useStore } from "./hooks/useStore";
import { isTypingTarget } from "./utils/format";

export function App() {
  const store = useStore();
  const [route, setRoute] = useState<ActiveRoute>({ kind: "inbox" });
  const [searchOpen, setSearchOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [projectFormState, setProjectFormState] = useState<{
    open: boolean;
    editing: Project | null;
  }>({ open: false, editing: null });

  const anyModalOpen =
    searchOpen || settingsOpen || shortcutsOpen || projectFormState.open;

  // Global keyboard shortcuts (Ctrl+K / /, ?, Z undo)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((v) => !v);
        return;
      }
      if (isTypingTarget(e.target)) return;

      if (
        (e.key === "/" ||
          (e.key.toLowerCase() === "q" && !e.metaKey && !e.ctrlKey && !e.altKey)) &&
        !anyModalOpen
      ) {
        e.preventDefault();
        setSearchOpen(true);
      } else if (e.key === "?" && !searchOpen && !settingsOpen && !projectFormState.open) {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
      } else if (
        e.key.toLowerCase() === "z" &&
        !e.metaKey &&
        !e.ctrlKey &&
        !anyModalOpen &&
        store.undoEntry
      ) {
        e.preventDefault();
        void store.undoLastAction();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [anyModalOpen, searchOpen, settingsOpen, projectFormState.open, store]);

  const collections = useMemo(() => {
    const inbox = [];
    const reference = [];
    const snoozed = [];
    const archive = [];
    const byProject: Record<string, number> = {};

    for (const b of store.bookmarks) {
      if (b.status === "inbox") inbox.push(b);
      else if (b.status === "reference") reference.push(b);
      else if (b.status === "snoozed") snoozed.push(b);
      else archive.push(b);

      for (const pid of b.projectIds) {
        byProject[pid] = (byProject[pid] ?? 0) + 1;
      }
    }

    return { inbox, reference, snoozed, archive, byProject };
  }, [store.bookmarks]);

  const activeProject =
    route.kind === "project"
      ? store.projects.find((p) => p.id === route.projectId) ?? null
      : null;

  // If the viewed project was deleted, fall back cleanly to inbox
  useEffect(() => {
    if (route.kind === "project" && !store.loading && !activeProject) {
      setRoute({ kind: "inbox" });
    }
  }, [route, store.loading, activeProject]);

  const activeProjectBookmarks = useMemo(() => {
    if (!activeProject) return [];
    return store.bookmarks.filter((b) =>
      b.projectIds.includes(activeProject.id)
    );
  }, [store.bookmarks, activeProject]);

  const hasSampleData = useMemo(
    () =>
      store.bookmarks.some((b) => b.isSample) ||
      store.projects.some((p) => p.isSample),
    [store.bookmarks, store.projects]
  );

  const handleSyncFromX = async () => {
    if (store.inExtension && !store.xPermissionGranted) {
      const ok = await store.grantXPermission();
      if (!ok) return;
    }
    await openXBookmarksPage();
  };

  if (store.loading) {
    return (
      <div className="h-full flex items-center justify-center bg-zinc-50 dark:bg-[#0c0c0f] text-zinc-500 text-sm">
        Loading XBookmarker...
      </div>
    );
  }

  return (
    <div className="h-full flex bg-zinc-50 dark:bg-[#0c0c0f] text-zinc-900 dark:text-zinc-100 overflow-hidden">
      <Sidebar
        route={route}
        onSelectRoute={setRoute}
        counts={{
          inbox: collections.inbox.length,
          reference: collections.reference.length,
          snoozed: collections.snoozed.length,
          archive: collections.archive.length,
          byProject: collections.byProject,
        }}
        projects={store.projects}
        syncMeta={store.syncMeta}
        onSyncFromX={() => void handleSyncFromX()}
        onNewProject={() => setProjectFormState({ open: true, editing: null })}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
      />

      <main className="flex-1 flex flex-col min-w-0 h-full relative">
        {/* Firefox MV3 optional host permission reminder banner */}
        {store.inExtension && !store.xPermissionGranted && (
          <div className="shrink-0 px-5 py-2.5 bg-amber-500/12 border-b border-amber-500/30 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-amber-800 dark:text-amber-200">
              <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0" />
              <span>
                Firefox needs one-time read-only permission for{" "}
                <strong>x.com</strong> so XBookmarker can capture bookmarks when
                you visit your Bookmarks page.
              </span>
            </div>
            <button
              type="button"
              onClick={() => void store.grantXPermission()}
              className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold cursor-pointer"
            >
              Grant x.com Access
            </button>
          </div>
        )}

        {route.kind === "inbox" && (
          <TriageView
            inboxBookmarks={collections.inbox}
            totalBookmarksCount={store.bookmarks.length}
            projects={store.projects}
            settings={store.settings}
            sprintStats={store.sprintStats}
            anyModalOpen={anyModalOpen}
            onSyncFromX={() => void handleSyncFromX()}
            onOpenSettings={() => setSettingsOpen(true)}
            onTriage={(id, status, opts) =>
              void store.triageBookmark(id, status, opts)
            }
            onAssignProjects={(id, projectIds, lane, opts) =>
              void store.assignProjects(id, projectIds, lane, opts)
            }
            onUpdateNote={(id, note) => void store.updateBookmarkNote(id, note)}
            onCreateProject={store.createProject}
            onUpdateSettings={(patch) => void store.updateSettings(patch)}
            onResetSprint={store.resetSprint}
            onSelectProject={(projectId) =>
              setRoute({ kind: "project", projectId })
            }
          />
        )}

        {route.kind === "project" && activeProject && (
          <ProjectSpaceView
            project={activeProject}
            bookmarks={activeProjectBookmarks}
            allProjects={store.projects}
            onUpdateNote={(id, note) => void store.updateBookmarkNote(id, note)}
            onUpdateLane={(id, lane) => void store.updateBookmarkLane(id, lane)}
            onAssignProjects={(id, projectIds, lane) =>
              void store.assignProjects(id, projectIds, lane)
            }
            onReturnToQueue={(id) => void store.triageBookmark(id, "inbox")}
            onCreateProject={store.createProject}
            onEditProject={() =>
              setProjectFormState({ open: true, editing: activeProject })
            }
            onDeleteProject={(id) => {
              void store.deleteProject(id);
              setRoute({ kind: "inbox" });
            }}
            onSelectProject={(projectId) =>
              setRoute({ kind: "project", projectId })
            }
            onToast={store.showToast}
          />
        )}

        {(route.kind === "reference" ||
          route.kind === "snoozed" ||
          route.kind === "archive") && (
          <CollectionView
            mode={route.kind}
            bookmarks={
              route.kind === "reference"
                ? collections.reference
                : route.kind === "snoozed"
                  ? collections.snoozed
                  : collections.archive
            }
            projects={store.projects}
            onUpdateNote={(id, note) => void store.updateBookmarkNote(id, note)}
            onReturnToQueue={(id) => void store.triageBookmark(id, "inbox")}
            onDiscard={(id) => void store.triageBookmark(id, "discarded")}
            onAssignProjects={(id, projectIds, lane, opts) =>
              void store.assignProjects(id, projectIds, lane, opts)
            }
            onCreateProject={store.createProject}
            onSelectProject={(projectId) =>
              setRoute({ kind: "project", projectId })
            }
          />
        )}

        {/* Undo / Status Toast */}
        {(store.undoEntry || store.toast) && (
          <div className="fixed bottom-20 right-6 z-40 flex flex-col items-end gap-2 pointer-events-none">
            {store.undoEntry && (
              <div className="pointer-events-auto flex items-center gap-3 px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-lg text-xs">
                <span className="text-zinc-700 dark:text-zinc-200 font-medium">
                  {store.undoEntry.label}
                </span>
                <button
                  type="button"
                  onClick={() => void store.undoLastAction()}
                  className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-blue-600 hover:bg-blue-500 text-white font-semibold cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Undo</span>
                  <kbd className="text-[10px] opacity-80 font-mono">Z</kbd>
                </button>
              </div>
            )}
            {store.toast && (
              <div className="pointer-events-auto px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-900 dark:bg-zinc-100 text-zinc-100 dark:text-zinc-900 shadow-lg text-xs font-medium">
                {store.toast}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Global Modals */}
      {searchOpen && (
        <CommandSearchModal
          bookmarks={store.bookmarks}
          projects={store.projects}
          onClose={() => setSearchOpen(false)}
          onSelectProject={(projectId) =>
            setRoute({ kind: "project", projectId })
          }
          onReturnToQueue={(id) => void store.triageBookmark(id, "inbox")}
        />
      )}

      {projectFormState.open && (
        <ProjectFormModal
          existing={projectFormState.editing}
          onClose={() => setProjectFormState({ open: false, editing: null })}
          onSubmit={async (data) => {
            if (projectFormState.editing) {
              await store.updateProject(projectFormState.editing.id, data);
            } else {
              const created = await store.createProject(data);
              setRoute({ kind: "project", projectId: created.id });
            }
          }}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          inExtension={store.inExtension}
          xPermissionGranted={store.xPermissionGranted}
          settings={store.settings}
          syncMeta={store.syncMeta}
          totalBookmarks={store.bookmarks.length}
          hasSampleData={hasSampleData}
          onClose={() => setSettingsOpen(false)}
          onGrantPermission={store.grantXPermission}
          onUpdateSettings={(patch) => void store.updateSettings(patch)}
          onExportBackup={store.exportBackup}
          onImportBackup={store.importBackup}
          onClearSampleData={store.clearSampleData}
          onToast={store.showToast}
        />
      )}

      {shortcutsOpen && (
        <ShortcutHelpModal onClose={() => setShortcutsOpen(false)} />
      )}
    </div>
  );
}
