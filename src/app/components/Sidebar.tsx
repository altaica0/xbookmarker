import {
  Archive,
  BookmarkCheck,
  Clock,
  FolderKanban,
  Inbox,
  Keyboard,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
} from "lucide-react";
import type { Project, SyncMeta } from "../../types/models";
import { PROJECT_COLORS, formatRelativeTime } from "../utils/format";

export type ActiveRoute =
  | { kind: "inbox" }
  | { kind: "reference" }
  | { kind: "snoozed" }
  | { kind: "archive" }
  | { kind: "project"; projectId: string };

interface SidebarProps {
  route: ActiveRoute;
  onSelectRoute: (route: ActiveRoute) => void;
  counts: {
    inbox: number;
    reference: number;
    snoozed: number;
    archive: number;
    byProject: Record<string, number>;
  };
  projects: Project[];
  syncMeta: SyncMeta;
  onSyncFromX: () => void;
  onNewProject: () => void;
  onOpenSearch: () => void;
  onOpenSettings: () => void;
  onOpenShortcuts: () => void;
}

export function Sidebar({
  route,
  onSelectRoute,
  counts,
  projects,
  syncMeta,
  onSyncFromX,
  onNewProject,
  onOpenSearch,
  onOpenSettings,
  onOpenShortcuts,
}: SidebarProps) {
  const activeProjects = projects.filter((p) => !p.archived);

  const navItemClass = (active: boolean) =>
    `w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
      active
        ? "bg-zinc-200/80 dark:bg-zinc-800/90 text-zinc-950 dark:text-zinc-50"
        : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/50 dark:hover:bg-zinc-800/50"
    }`;

  return (
    <aside className="w-64 shrink-0 h-full border-r border-zinc-200 dark:border-zinc-800/80 bg-zinc-50 dark:bg-[#0f0f13] flex flex-col select-none">
      {/* Brand + Sync CTA */}
      <div className="p-3.5 border-b border-zinc-200/80 dark:border-zinc-800/70">
        <div className="flex items-center justify-between mb-3">
          <button
            type="button"
            onClick={() => onSelectRoute({ kind: "inbox" })}
            className="flex items-center gap-2.5 text-left group cursor-pointer"
          >
            <img
              src="./icons/icon.svg"
              alt="XBookmarker"
              className="w-7 h-7 rounded-lg shadow-sm"
            />
            <div>
              <div className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 leading-tight">
                XBookmarker
              </div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-500 leading-tight">
                {syncMeta.lastSyncAt
                  ? `Synced ${formatRelativeTime(syncMeta.lastSyncAt)}`
                  : "Not synced yet"}
              </div>
            </div>
          </button>
          <button
            type="button"
            onClick={onOpenSearch}
            title="Quick search (Q or Ctrl+K)"
            className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/70 transition-colors cursor-pointer"
          >
            <Search className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={onSyncFromX}
          title="Open x.com/i/bookmarks and scroll down to sync"
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Sync from X Bookmarks
        </button>
      </div>

      {/* Primary Views */}
      <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-5">
        <nav className="space-y-0.5">
          <button
            type="button"
            onClick={() => onSelectRoute({ kind: "inbox" })}
            className={navItemClass(route.kind === "inbox")}
          >
            <span className="flex items-center gap-2.5">
              <Inbox className="w-4 h-4 text-blue-500" />
              <span>Queue</span>
            </span>
            {counts.inbox > 0 && (
              <span className="px-1.5 py-0.5 text-[11px] font-semibold rounded-md bg-blue-500/15 text-blue-600 dark:text-blue-400">
                {counts.inbox}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onSelectRoute({ kind: "reference" })}
            className={navItemClass(route.kind === "reference")}
          >
            <span className="flex items-center gap-2.5">
              <BookmarkCheck className="w-4 h-4 text-emerald-500" />
              <span>References</span>
            </span>
            {counts.reference > 0 && (
              <span className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                {counts.reference}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onSelectRoute({ kind: "snoozed" })}
            className={navItemClass(route.kind === "snoozed")}
          >
            <span className="flex items-center gap-2.5">
              <Clock className="w-4 h-4 text-amber-500" />
              <span>Snoozed</span>
            </span>
            {counts.snoozed > 0 && (
              <span className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                {counts.snoozed}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onSelectRoute({ kind: "archive" })}
            className={navItemClass(route.kind === "archive")}
          >
            <span className="flex items-center gap-2.5">
              <Archive className="w-4 h-4 text-zinc-400" />
              <span>Archive</span>
            </span>
            {counts.archive > 0 && (
              <span className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                {counts.archive}
              </span>
            )}
          </button>
        </nav>

        {/* Projects */}
        <div>
          <div className="flex items-center justify-between px-2.5 mb-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-500 flex items-center gap-1.5">
              <FolderKanban className="w-3.5 h-3.5" />
              Projects
            </span>
            <button
              type="button"
              onClick={onNewProject}
              title="New project"
              className="p-1 rounded-md text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/70 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          {activeProjects.length === 0 ? (
            <button
              type="button"
              onClick={onNewProject}
              className="w-full px-2.5 py-2.5 rounded-lg border border-dashed border-zinc-300 dark:border-zinc-800 text-xs text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 hover:border-zinc-400 dark:hover:border-zinc-700 transition-colors text-left flex items-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-blue-500 shrink-0" />
              <span>Create your first project</span>
            </button>
          ) : (
            <div className="space-y-0.5">
              {activeProjects.map((project) => {
                const active =
                  route.kind === "project" && route.projectId === project.id;
                const count = counts.byProject[project.id] ?? 0;
                const palette = PROJECT_COLORS[project.color] ?? PROJECT_COLORS.blue;
                return (
                  <button
                    key={project.id}
                    type="button"
                    onClick={() =>
                      onSelectRoute({ kind: "project", projectId: project.id })
                    }
                    className={navItemClass(active)}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-2.5 h-2.5 rounded-full shrink-0 ${palette.dot}`}
                      />
                      <span className="truncate">{project.name}</span>
                    </span>
                    {count > 0 && (
                      <span className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums shrink-0">
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Utility Strip */}
      <div className="p-2.5 border-t border-zinc-200/80 dark:border-zinc-800/70 flex items-center justify-between gap-1">
        <button
          type="button"
          onClick={onOpenSettings}
          className="flex-1 flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/70 transition-colors cursor-pointer"
        >
          <Settings className="w-3.5 h-3.5" />
          <span>Settings</span>
        </button>
        <button
          type="button"
          onClick={onOpenShortcuts}
          title="Keyboard shortcuts (?)"
          className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/70 transition-colors cursor-pointer"
        >
          <Keyboard className="w-4 h-4" />
        </button>
      </div>
    </aside>
  );
}
