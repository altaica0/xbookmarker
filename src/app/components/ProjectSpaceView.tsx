import { useMemo, useState } from "react";
import {
  Check,
  Columns3,
  Copy,
  Download,
  Edit3,
  FolderMinus,
  Inbox,
  LayoutList,
  Search,
  Trash2,
} from "lucide-react";
import { downloadTextFile } from "../../export/backup";
import {
  exportProjectToMarkdown,
  slugifyFilename,
} from "../../export/markdown";
import type {
  Bookmark,
  ContentKind,
  Project,
  ProjectColorKey,
  ProjectLane,
} from "../../types/models";
import {
  CONTENT_KIND_META,
  PROJECT_COLORS,
  PROJECT_LANES,
} from "../utils/format";
import { sanitizeHttpUrl } from "../../utils/url";
import { BookmarkCard } from "./BookmarkCard";
import { ProjectPickerModal } from "./ProjectPickerModal";

interface ProjectSpaceViewProps {
  project: Project;
  bookmarks: Bookmark[];
  allProjects: Project[];
  onUpdateNote: (id: string, note: string) => void;
  onUpdateLane: (id: string, lane: ProjectLane) => void;
  onAssignProjects: (
    id: string,
    projectIds: string[],
    lane?: ProjectLane
  ) => void;
  onReturnToQueue: (id: string) => void;
  onCreateProject: (input: {
    name: string;
    description: string;
    color: ProjectColorKey;
  }) => Promise<Project>;
  onEditProject: () => void;
  onDeleteProject: (id: string) => void;
  onSelectProject: (projectId: string) => void;
  onToast: (msg: string) => void;
}

export function ProjectSpaceView({
  project,
  bookmarks,
  allProjects,
  onUpdateNote,
  onUpdateLane,
  onAssignProjects,
  onReturnToQueue,
  onCreateProject,
  onEditProject,
  onDeleteProject,
  onSelectProject,
  onToast,
}: ProjectSpaceViewProps) {
  const [viewMode, setViewMode] = useState<"list" | "board">("list");
  const [laneFilter, setLaneFilter] = useState<ProjectLane | "all">("all");
  const [kindFilter, setKindFilter] = useState<ContentKind | "all">("all");
  const [search, setSearch] = useState("");
  const [copiedMd, setCopiedMd] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editingBookmark, setEditingBookmark] = useState<Bookmark | null>(null);

  const palette = PROJECT_COLORS[project.color] ?? PROJECT_COLORS.blue;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookmarks.filter((b) => {
      if (laneFilter !== "all" && (b.projectLane ?? "to-try") !== laneFilter) {
        return false;
      }
      if (kindFilter !== "all" && b.contentKind !== kindFilter) {
        return false;
      }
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
  }, [bookmarks, laneFilter, kindFilter, search]);

  const handleCopyMarkdown = async () => {
    const md = exportProjectToMarkdown(project, bookmarks);
    await navigator.clipboard.writeText(md);
    setCopiedMd(true);
    onToast(`Copied "${project.name}" Markdown to clipboard`);
    window.setTimeout(() => setCopiedMd(false), 2000);
  };

  const handleDownloadMarkdown = () => {
    const md = exportProjectToMarkdown(project, bookmarks);
    const filename = `${slugifyFilename(project.name)}-bookmarks.md`;
    downloadTextFile(filename, md, "text/markdown;charset=utf-8");
    onToast(`Exported ${filename}`);
  };

  const removeFromThisProject = (b: Bookmark) => {
    const nextIds = b.projectIds.filter((pid) => pid !== project.id);
    onAssignProjects(b.id, nextIds, b.projectLane);
  };

  return (
    <div className="flex-1 flex flex-col h-full min-w-0">
      {/* Header */}
      <header className="shrink-0 px-6 py-4 border-b border-zinc-200 dark:border-zinc-800/80 bg-white/80 dark:bg-[#0f0f13]/90">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <span className={`w-3 h-3 rounded-full shrink-0 ${palette.dot}`} />
              <h1 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 truncate">
                {project.name}
              </h1>
              <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 tabular-nums">
                {bookmarks.length}
              </span>
            </div>
            {project.description && (
              <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1 max-w-2xl">
                {project.description}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyMarkdown()}
              disabled={bookmarks.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-semibold text-zinc-700 dark:text-zinc-200 disabled:opacity-40 transition-colors cursor-pointer"
            >
              {copiedMd ? (
                <Check className="w-3.5 h-3.5 text-emerald-500" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedMd ? "Copied" : "Copy Markdown"}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadMarkdown}
              disabled={bookmarks.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-sm disabled:opacity-40 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export .md</span>
            </button>

            <button
              type="button"
              onClick={onEditProject}
              title="Edit project"
              className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <Edit3 className="w-4 h-4" />
            </button>

            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                title="Delete project"
                className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-500 hover:text-rose-500 hover:border-rose-500/30 hover:bg-rose-500/10 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            ) : (
              <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border border-rose-500/40 bg-rose-500/10 text-xs">
                <span className="text-rose-600 dark:text-rose-300 font-medium">
                  Delete?
                </span>
                <button
                  type="button"
                  onClick={() => onDeleteProject(project.id)}
                  className="px-2 py-0.5 rounded bg-rose-600 text-white font-semibold cursor-pointer"
                >
                  Yes
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-1.5 py-0.5 text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
                >
                  No
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Sub-toolbar */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {/* Search */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter project bookmarks..."
                className="pl-8 pr-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-blue-500/60 w-52"
              />
            </div>

            {viewMode === "list" && (
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={() => setLaneFilter("all")}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer ${
                    laneFilter === "all"
                      ? "bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900"
                      : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/60 dark:hover:bg-zinc-800"
                  }`}
                >
                  All tags
                </button>
                {PROJECT_LANES.map((l) => (
                  <button
                    key={l.key}
                    type="button"
                    onClick={() => setLaneFilter(l.key)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer ${
                      laneFilter === l.key
                        ? "bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900"
                        : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/60 dark:hover:bg-zinc-800"
                    }`}
                  >
                    {l.label}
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

          {/* View Toggle */}
          <div className="inline-flex rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-100/70 dark:bg-zinc-900 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                viewMode === "list"
                  ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs"
                  : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
              }`}
            >
              <LayoutList className="w-3.5 h-3.5" />
              List
            </button>
            <button
              type="button"
              onClick={() => setViewMode("board")}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                viewMode === "board"
                  ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs"
                  : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
              }`}
            >
              <Columns3 className="w-3.5 h-3.5" />
              Board
            </button>
          </div>
        </div>
      </header>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-6">
        {bookmarks.length === 0 ? (
          <div className="max-w-md mx-auto text-center py-16">
            <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
              No bookmarks linked to "{project.name}" yet
            </p>
            <p className="text-xs text-zinc-500 leading-relaxed">
              Press <kbd className="kbd border-zinc-300 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-800">F</kbd>{" "}
              in your queue to add bookmarks to this project.
            </p>
          </div>
        ) : viewMode === "list" ? (
          <div className="max-w-3xl mx-auto space-y-4">
            {filtered.map((b) => (
              <div key={b.id} className="space-y-1.5">
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-zinc-500">Tag:</span>
                    <select
                      value={b.projectLane ?? "to-try"}
                      onChange={(e) =>
                        onUpdateLane(b.id, e.target.value as ProjectLane)
                      }
                      className="text-xs font-medium rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2 py-0.5 text-zinc-700 dark:text-zinc-200 cursor-pointer"
                    >
                      {PROJECT_LANES.map((l) => (
                        <option key={l.key} value={l.key}>
                          {l.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    {b.status !== "inbox" && (
                      <button
                        type="button"
                        onClick={() => onReturnToQueue(b.id)}
                        className="inline-flex items-center gap-1 text-zinc-500 hover:text-blue-500 cursor-pointer"
                      >
                        <Inbox className="w-3.5 h-3.5" />
                        <span>Back to Queue</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => removeFromThisProject(b)}
                      className="inline-flex items-center gap-1 text-zinc-500 hover:text-rose-500 cursor-pointer"
                    >
                      <FolderMinus className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>
                <BookmarkCard
                  bookmark={b}
                  projects={allProjects}
                  compact
                  onUpdateNote={onUpdateNote}
                  onOpenProjectPicker={() => setEditingBookmark(b)}
                  onSelectProject={onSelectProject}
                />
              </div>
            ))}
            {filtered.length === 0 && (
              <div className="text-center py-12 text-sm text-zinc-500">
                No bookmarks match the current search or filter.
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
            {PROJECT_LANES.map((lane) => {
              const items = filtered.filter(
                (b) => (b.projectLane ?? "to-try") === lane.key
              );
              return (
                <div
                  key={lane.key}
                  className="rounded-2xl border border-zinc-200 dark:border-zinc-800/80 bg-zinc-50/70 dark:bg-[#111115] p-3 space-y-3"
                >
                  <div className="flex items-center justify-between px-1">
                    <div>
                      <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        {lane.label}
                      </div>
                      <div className="text-[11px] text-zinc-500">
                        {lane.description}
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-zinc-200/80 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 tabular-nums">
                      {items.length}
                    </span>
                  </div>

                  {items.length === 0 ? (
                    <div className="py-6 text-center text-[11px] text-zinc-500 border border-dashed border-zinc-200 dark:border-zinc-800 rounded-xl">
                      No bookmarks
                    </div>
                  ) : (
                    items.map((b) => (
                      <div
                        key={b.id}
                        className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#16161c] p-3.5 space-y-2.5 shadow-xs"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-zinc-800 dark:text-zinc-200 truncate">
                            @{b.authorHandle}
                          </span>
                          <select
                            value={b.projectLane ?? "to-try"}
                            onChange={(e) =>
                              onUpdateLane(b.id, e.target.value as ProjectLane)
                            }
                            aria-label="Change tag"
                            className="text-[11px] rounded border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-1.5 py-0.5 text-zinc-600 dark:text-zinc-300 cursor-pointer"
                          >
                            {PROJECT_LANES.map((opt) => (
                              <option key={opt.key} value={opt.key}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        {b.note && (
                          <div className="rounded-lg bg-blue-500/8 border border-blue-500/20 px-2.5 py-1.5 text-xs text-blue-800 dark:text-blue-200 leading-relaxed">
                            {b.note}
                          </div>
                        )}

                        <p className="text-xs text-zinc-600 dark:text-zinc-300 line-clamp-4 whitespace-pre-wrap leading-relaxed">
                          {b.article?.title || b.text}
                        </p>

                        {b.links[0] && sanitizeHttpUrl(b.links[0].url) && (
                          <a
                            href={sanitizeHttpUrl(b.links[0].url)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block truncate text-[11px] text-blue-600 dark:text-blue-400 hover:underline"
                          >
                            {b.links[0].title || b.links[0].displayUrl}
                          </a>
                        )}

                        <div className="pt-1.5 border-t border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between text-[11px]">
                          {sanitizeHttpUrl(b.url) ? (
                            <a
                              href={sanitizeHttpUrl(b.url)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
                            >
                              Open on X →
                            </a>
                          ) : (
                            <span />
                          )}
                          <button
                            type="button"
                            onClick={() => removeFromThisProject(b)}
                            className="text-zinc-400 hover:text-rose-500 cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {editingBookmark && (
        <ProjectPickerModal
          bookmark={editingBookmark}
          projects={allProjects}
          onClose={() => setEditingBookmark(null)}
          onCreateProject={onCreateProject}
          onConfirm={(projectIds, lane) =>
            onAssignProjects(editingBookmark.id, projectIds, lane)
          }
        />
      )}
    </div>
  );
}
