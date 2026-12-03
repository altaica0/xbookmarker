import { useMemo, useState } from "react";
import {
  Archive,
  BookmarkCheck,
  Clock,
  Inbox,
  Search,
  Trash2,
} from "lucide-react";
import type {
  Bookmark,
  ContentKind,
  Project,
  ProjectColorKey,
  ProjectLane,
} from "../../types/models";
import { CONTENT_KIND_META, formatFutureDate } from "../utils/format";
import { BookmarkCard } from "./BookmarkCard";
import { ProjectPickerModal } from "./ProjectPickerModal";

interface CollectionViewProps {
  mode: "reference" | "snoozed" | "archive";
  bookmarks: Bookmark[];
  projects: Project[];
  onUpdateNote: (id: string, note: string) => void;
  onReturnToQueue: (id: string) => void;
  onDiscard: (id: string) => void;
  onAssignProjects: (
    id: string,
    projectIds: string[],
    lane?: ProjectLane,
    options?: { clearFromReference?: boolean }
  ) => void;
  onCreateProject: (input: {
    name: string;
    description: string;
    color: ProjectColorKey;
  }) => Promise<Project>;
  onSelectProject: (projectId: string) => void;
}

export function CollectionView({
  mode,
  bookmarks,
  projects,
  onUpdateNote,
  onReturnToQueue,
  onDiscard,
  onAssignProjects,
  onCreateProject,
  onSelectProject,
}: CollectionViewProps) {
  const [search, setSearch] = useState("");
  const [kindFilter, setKindFilter] = useState<ContentKind | "all">("all");
  const [archiveSub, setArchiveSub] = useState<"all" | "done" | "discarded">(
    "all"
  );
  const [editingBookmark, setEditingBookmark] = useState<Bookmark | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookmarks.filter((b) => {
      if (mode === "archive" && archiveSub !== "all" && b.status !== archiveSub) {
        return false;
      }
      if (kindFilter !== "all" && b.contentKind !== kindFilter) return false;
      if (!q) return true;
      return (
        b.text.toLowerCase().includes(q) ||
        b.note.toLowerCase().includes(q) ||
        b.authorName.toLowerCase().includes(q) ||
        b.authorHandle.toLowerCase().includes(q) ||
        b.links.some(
          (l) =>
            l.url.toLowerCase().includes(q) ||
            (l.title?.toLowerCase().includes(q) ?? false)
        )
      );
    });
  }, [bookmarks, mode, archiveSub, kindFilter, search]);

  const headerMeta =
    mode === "reference"
      ? {
          icon: <BookmarkCheck className="w-5 h-5 text-emerald-500" />,
          title: "References",
          subtitle: "Saved guides, articles, and tools for later.",
        }
      : mode === "snoozed"
        ? {
            icon: <Clock className="w-5 h-5 text-amber-500" />,
            title: "Snoozed",
            subtitle: "Parked bookmarks that return to your queue when due.",
          }
        : {
            icon: <Archive className="w-5 h-5 text-zinc-400" />,
            title: "Archive",
            subtitle:
              "Bookmarks marked Done or Discarded. They won't re-enter your queue on sync.",
          };

  return (
    <div className="flex-1 flex flex-col h-full min-w-0">
      <header className="shrink-0 px-6 py-4 border-b border-zinc-200 dark:border-zinc-800/80 bg-white/80 dark:bg-[#0f0f13]/90">
        <div className="flex items-center gap-2.5 mb-1">
          {headerMeta.icon}
          <h1 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
            {headerMeta.title}
          </h1>
          <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 tabular-nums">
            {bookmarks.length}
          </span>
        </div>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          {headerMeta.subtitle}
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${headerMeta.title.toLowerCase()}...`}
              className="pl-8 pr-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-blue-500/60 w-56"
            />
          </div>

          {mode === "archive" && (
            <div className="inline-flex rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-100/70 dark:bg-zinc-900 p-0.5 text-xs">
              {(["all", "done", "discarded"] as const).map((sub) => (
                <button
                  key={sub}
                  type="button"
                  onClick={() => setArchiveSub(sub)}
                  className={`px-2.5 py-1 rounded-md font-medium capitalize cursor-pointer ${
                    archiveSub === sub
                      ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs"
                      : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
                  }`}
                >
                  {sub}
                </button>
              ))}
            </div>
          )}

          <select
            value={kindFilter}
            onChange={(e) =>
              setKindFilter(e.target.value as ContentKind | "all")
            }
            className="px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-xs text-zinc-700 dark:text-zinc-300 focus:outline-none cursor-pointer"
          >
            <option value="all">All types</option>
            {Object.entries(CONTENT_KIND_META).map(([k, meta]) => (
              <option key={k} value={k}>
                {meta.label}
              </option>
            ))}
          </select>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-6">
        {filtered.length === 0 ? (
          <div className="max-w-md mx-auto text-center py-16 text-sm text-zinc-500">
            {bookmarks.length === 0
              ? `Nothing in ${headerMeta.title} yet.`
              : "No items match your search or filter."}
          </div>
        ) : (
          <div className="max-w-3xl mx-auto space-y-4">
            {filtered.map((b) => (
              <div key={b.id} className="space-y-1.5">
                <div className="flex items-center justify-between px-1 text-xs">
                  <div className="flex items-center gap-2 text-zinc-500">
                    {mode === "snoozed" && b.snoozedUntil && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/12 text-amber-700 dark:text-amber-300 border border-amber-500/25 font-medium">
                        <Clock className="w-3 h-3" />
                        Wakes {formatFutureDate(b.snoozedUntil)}
                      </span>
                    )}
                    {mode === "archive" && (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-medium capitalize ${
                          b.status === "done"
                            ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                            : "bg-rose-500/12 text-rose-600 dark:text-rose-300"
                        }`}
                      >
                        {b.status}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => onReturnToQueue(b.id)}
                      className="inline-flex items-center gap-1 text-zinc-500 hover:text-blue-500 font-medium cursor-pointer"
                    >
                      <Inbox className="w-3.5 h-3.5" />
                      <span>
                        {mode === "snoozed" ? "Wake now" : "Move back to Queue"}
                      </span>
                    </button>
                    {mode === "reference" && (
                      <button
                        type="button"
                        onClick={() => onDiscard(b.id)}
                        className="inline-flex items-center gap-1 text-zinc-500 hover:text-rose-500 font-medium cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Discard</span>
                      </button>
                    )}
                  </div>
                </div>
                <BookmarkCard
                  bookmark={b}
                  projects={projects}
                  compact
                  onUpdateNote={onUpdateNote}
                  onOpenProjectPicker={() => setEditingBookmark(b)}
                  onSelectProject={onSelectProject}
                />
              </div>
            ))}
          </div>
        )}
      </div>

      {editingBookmark && (
        <ProjectPickerModal
          bookmark={editingBookmark}
          projects={projects}
          onClose={() => setEditingBookmark(null)}
          onCreateProject={onCreateProject}
          onConfirm={(projectIds, lane) =>
            onAssignProjects(editingBookmark.id, projectIds, lane, {
              clearFromReference: mode === "reference",
            })
          }
        />
      )}
    </div>
  );
}
