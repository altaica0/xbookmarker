import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookmarkCheck,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  FolderPlus,
  RefreshCw,
  Shuffle,
  Sparkles,
  Trash2,
} from "lucide-react";
import type {
  Bookmark,
  ContentKind,
  Project,
  ProjectColorKey,
  ProjectLane,
  QueueOrder,
  SprintSize,
  UserSettings,
} from "../../types/models";
import type { SprintStats } from "../hooks/useStore";
import { CONTENT_KIND_META, isTypingTarget } from "../utils/format";
import { BookmarkCard } from "./BookmarkCard";
import { ProjectPickerModal } from "./ProjectPickerModal";
import { SnoozePopover } from "./SnoozePopover";

interface TriageViewProps {
  inboxBookmarks: Bookmark[];
  totalBookmarksCount: number;
  projects: Project[];
  settings: UserSettings;
  sprintStats: SprintStats;
  anyModalOpen: boolean;
  onSyncFromX: () => void;
  onOpenSettings: () => void;
  onTriage: (
    id: string,
    status: "done" | "reference" | "snoozed" | "discarded",
    options?: { snoozedUntil?: string; recordSprint?: boolean; undoLabel?: string }
  ) => void;
  onAssignProjects: (
    id: string,
    projectIds: string[],
    lane: ProjectLane,
    options?: { clearFromInbox?: boolean; recordSprint?: boolean }
  ) => void;
  onUpdateNote: (id: string, note: string) => void;
  onCreateProject: (input: {
    name: string;
    description: string;
    color: ProjectColorKey;
  }) => Promise<Project>;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onResetSprint: () => void;
  onSelectProject: (projectId: string) => void;
}

const SPRINT_OPTIONS: Array<{ value: SprintSize; label: string }> = [
  { value: 5, label: "5" },
  { value: 10, label: "10" },
  { value: 20, label: "20" },
  { value: 0, label: "∞" },
];

export function TriageView({
  inboxBookmarks,
  totalBookmarksCount,
  projects,
  settings,
  sprintStats,
  anyModalOpen,
  onSyncFromX,
  onOpenSettings,
  onTriage,
  onAssignProjects,
  onUpdateNote,
  onCreateProject,
  onUpdateSettings,
  onResetSprint,
  onSelectProject,
}: TriageViewProps) {
  const [kindFilter, setKindFilter] = useState<ContentKind | "all">("all");
  const [cursorIdx, setCursorIdx] = useState(0);
  const [shuffleSeed, setShuffleSeed] = useState(1);
  const [projectPickerOpen, setProjectPickerOpen] = useState(false);
  const [snoozeOpen, setSnoozeOpen] = useState(false);

  const noteInputRef = useRef<HTMLTextAreaElement | null>(null);

  // Count content kinds present in inbox
  const kindCounts = useMemo(() => {
    const map = new Map<ContentKind, number>();
    for (const b of inboxBookmarks) {
      map.set(b.contentKind, (map.get(b.contentKind) ?? 0) + 1);
    }
    return map;
  }, [inboxBookmarks]);

  const orderedQueue = useMemo(() => {
    const filtered =
      kindFilter === "all"
        ? [...inboxBookmarks]
        : inboxBookmarks.filter((b) => b.contentKind === kindFilter);

    if (settings.queueOrder === "oldest") {
      return filtered.reverse();
    }
    if (settings.queueOrder === "shuffle") {
      // Deterministic lightweight Fisher-Yates using shuffleSeed + id hash
      const arr = [...filtered];
      let seed = shuffleSeed * 2654435761;
      for (let i = arr.length - 1; i > 0; i--) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const j = seed % (i + 1);
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    }
    return filtered;
  }, [inboxBookmarks, kindFilter, settings.queueOrder, shuffleSeed]);

  // Keep cursor in bounds when items are cleared or filters change
  useEffect(() => {
    if (orderedQueue.length === 0) {
      setCursorIdx(0);
    } else if (cursorIdx >= orderedQueue.length) {
      setCursorIdx(orderedQueue.length - 1);
    }
  }, [orderedQueue.length, cursorIdx]);

  const sprintGoalHit =
    settings.sprintSize > 0 &&
    sprintStats.cleared >= settings.sprintSize &&
    orderedQueue.length > 0;

  const currentBookmark = !sprintGoalHit
    ? orderedQueue[cursorIdx] ?? null
    : null;

  // Keyboard shortcuts for fast triage
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (anyModalOpen || projectPickerOpen || snoozeOpen || !currentBookmark) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isTypingTarget(e.target)) return;

      const key = e.key.toLowerCase();
      if (key === "e") {
        e.preventDefault();
        onTriage(currentBookmark.id, "done", { recordSprint: true });
      } else if (key === "f") {
        e.preventDefault();
        setProjectPickerOpen(true);
      } else if (key === "r") {
        e.preventDefault();
        onTriage(currentBookmark.id, "reference", { recordSprint: true });
      } else if (key === "s") {
        e.preventDefault();
        setSnoozeOpen(true);
      } else if (key === "x") {
        e.preventDefault();
        onTriage(currentBookmark.id, "discarded", { recordSprint: true });
      } else if (key === "c") {
        e.preventDefault();
        noteInputRef.current?.focus();
      } else if (key === "w") {
        e.preventDefault();
        window.open(currentBookmark.url, "_blank", "noopener,noreferrer");
      } else if (key === "d" || e.key === "ArrowRight") {
        e.preventDefault();
        setCursorIdx((i) =>
          orderedQueue.length > 1 ? (i + 1) % orderedQueue.length : 0
        );
      } else if (key === "a" || e.key === "ArrowLeft") {
        e.preventDefault();
        setCursorIdx((i) =>
          orderedQueue.length > 1
            ? (i - 1 + orderedQueue.length) % orderedQueue.length
            : 0
        );
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    anyModalOpen,
    projectPickerOpen,
    snoozeOpen,
    currentBookmark,
    orderedQueue.length,
    onTriage,
  ]);

  const setOrder = (order: QueueOrder) => {
    if (order === "shuffle") {
      setShuffleSeed((s) => s + 1);
    }
    setCursorIdx(0);
    onUpdateSettings({ queueOrder: order });
  };

  // First-time empty workspace onboarding
  if (totalBookmarksCount === 0) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 overflow-y-auto">
        <div className="max-w-lg w-full text-center">
          <div className="w-14 h-14 rounded-2xl bg-blue-500/12 border border-blue-500/25 flex items-center justify-center mx-auto mb-5">
            <Sparkles className="w-7 h-7 text-blue-500" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 mb-2">
            Organize your X bookmarks
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed mb-7">
            Stored locally in your browser. Read-only on X — nothing is modified
            or deleted on your account.
          </p>

          <div className="text-left rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#141418] p-5 mb-6 space-y-3.5">
            <div className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-full bg-blue-500/15 text-blue-600 dark:text-blue-400 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                1
              </span>
              <div className="text-sm text-zinc-700 dark:text-zinc-300">
                <strong className="text-zinc-900 dark:text-zinc-100">
                  Open your X Bookmarks page
                </strong>{" "}
                — click below to open <code className="text-xs px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800">x.com/i/bookmarks</code>.
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-full bg-blue-500/15 text-blue-600 dark:text-blue-400 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                2
              </span>
              <div className="text-sm text-zinc-700 dark:text-zinc-300">
                <strong className="text-zinc-900 dark:text-zinc-100">
                  Scroll through your bookmarks
                </strong>{" "}
                — XBookmarker captures each page automatically as X loads it.
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-full bg-blue-500/15 text-blue-600 dark:text-blue-400 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                3
              </span>
              <div className="text-sm text-zinc-700 dark:text-zinc-300">
                <strong className="text-zinc-900 dark:text-zinc-100">
                  Sort through your queue
                </strong>{" "}
                — mark Done, attach to a project with a note, save to
                References, or export to Markdown.
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onSyncFromX}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Open X Bookmarks to Sync
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Inbox Zero state
  if (inboxBookmarks.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 overflow-y-auto">
        <div className="max-w-md w-full text-center">
          <div className="w-14 h-14 rounded-2xl bg-emerald-500/12 border border-emerald-500/25 flex items-center justify-center mx-auto mb-5">
            <CheckCircle2 className="w-7 h-7 text-emerald-500" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 mb-2">
            Inbox Zero
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed mb-6">
            You've processed every bookmark in your queue.
          </p>

          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#141418] p-4 mb-6 text-left text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
            <strong className="text-zinc-900 dark:text-zinc-100 block mb-1">
              Want to clear X's Bookmarks tab too?
            </strong>
            Open Settings to save a JSON backup first, then use X's native{" "}
            <strong>··· → Clear all Bookmarks</strong> button once.
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={onSyncFromX}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Check X for New Bookmarks
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 text-sm font-medium cursor-pointer"
            >
              Backup & Settings
            </button>
          </div>
        </div>
      </div>
    );
  }

  const sprintPercent =
    settings.sprintSize > 0
      ? Math.min(100, Math.round((sprintStats.cleared / settings.sprintSize) * 100))
      : 0;

  return (
    <div className="flex-1 flex flex-col h-full min-w-0">
      {/* Top Queue Controls Bar */}
      <header className="shrink-0 px-6 py-3 border-b border-zinc-200 dark:border-zinc-800/80 bg-white/70 dark:bg-[#0f0f13]/80 backdrop-blur-sm flex flex-wrap items-center justify-between gap-3">
        {/* Left: Order & Kind Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-100/70 dark:bg-zinc-900 p-0.5 text-xs">
            {(["newest", "oldest", "shuffle"] as QueueOrder[]).map((order) => (
              <button
                key={order}
                type="button"
                onClick={() => setOrder(order)}
                className={`px-2.5 py-1 rounded-md font-medium capitalize inline-flex items-center gap-1 transition-colors cursor-pointer ${
                  settings.queueOrder === order
                    ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs"
                    : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
                }`}
              >
                {order === "shuffle" && <Shuffle className="w-3 h-3" />}
                {order}
              </button>
            ))}
          </div>

          <div className="h-4 w-px bg-zinc-200 dark:bg-zinc-800 mx-0.5 hidden sm:block" />

          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setKindFilter("all");
                setCursorIdx(0);
              }}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                kindFilter === "all"
                  ? "bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900"
                  : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/70"
              }`}
            >
              All ({inboxBookmarks.length})
            </button>
            {Array.from(kindCounts.entries()).map(([kind, count]) => {
              const meta = CONTENT_KIND_META[kind];
              const active = kindFilter === kind;
              return (
                <button
                  key={kind}
                  type="button"
                  onClick={() => {
                    setKindFilter(kind);
                    setCursorIdx(0);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? "bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900"
                      : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/70"
                  }`}
                >
                  {meta.shortLabel} ({count})
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Sprint Meter */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
            <span className="font-medium text-zinc-700 dark:text-zinc-300 tabular-nums">
              {settings.sprintSize > 0
                ? `Sprint ${sprintStats.cleared}/${settings.sprintSize}`
                : `${sprintStats.cleared} cleared`}
            </span>
            {settings.sprintSize > 0 && (
              <div className="w-20 h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                <div
                  className="h-full bg-blue-500 rounded-full transition-all duration-300"
                  style={{ width: `${sprintPercent}%` }}
                />
              </div>
            )}
          </div>

          <div
            title="Sprint size"
            className="inline-flex rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-100/70 dark:bg-zinc-900 p-0.5 text-[11px]"
          >
            {SPRINT_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onUpdateSettings({ sprintSize: opt.value })}
                className={`px-2 py-0.5 rounded-md font-medium transition-colors cursor-pointer ${
                  settings.sprintSize === opt.value
                    ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs"
                    : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Main Centered Stage */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-6 flex flex-col items-center">
        {sprintGoalHit ? (
          <div className="my-auto max-w-md w-full rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#141418] p-7 text-center shadow-sm">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/12 border border-emerald-500/25 flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-6 h-6 text-emerald-500" />
            </div>
            <h2 className="text-xl font-bold text-zinc-900 dark:text-zinc-50 mb-1.5">
              Sprint complete! ({sprintStats.cleared} cleared)
            </h2>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mb-5">
              {orderedQueue.length} bookmark{orderedQueue.length === 1 ? "" : "s"}{" "}
              left in your queue.
            </p>
            <div className="grid grid-cols-2 gap-2 text-left text-xs mb-6">
              <div className="rounded-xl bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200/80 dark:border-zinc-800 px-3 py-2.5">
                <div className="text-zinc-500">Marked Done</div>
                <div className="text-base font-bold text-zinc-900 dark:text-zinc-100 tabular-nums">
                  {sprintStats.done}
                </div>
              </div>
              <div className="rounded-xl bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200/80 dark:border-zinc-800 px-3 py-2.5">
                <div className="text-zinc-500">Added to Projects</div>
                <div className="text-base font-bold text-blue-600 dark:text-blue-400 tabular-nums">
                  {sprintStats.project}
                </div>
              </div>
              <div className="rounded-xl bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200/80 dark:border-zinc-800 px-3 py-2.5">
                <div className="text-zinc-500">Saved to References</div>
                <div className="text-base font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {sprintStats.reference}
                </div>
              </div>
              <div className="rounded-xl bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200/80 dark:border-zinc-800 px-3 py-2.5">
                <div className="text-zinc-500">Snoozed / Discarded</div>
                <div className="text-base font-bold text-zinc-900 dark:text-zinc-100 tabular-nums">
                  {sprintStats.snoozed + sprintStats.discarded}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onResetSprint}
              className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer"
            >
              Start Next {settings.sprintSize}
            </button>
          </div>
        ) : currentBookmark ? (
          <div className="w-full max-w-2xl space-y-3">
            {/* Queue Position Meta */}
            <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400 px-1">
              <span className="tabular-nums font-medium">
                Item {cursorIdx + 1} of {orderedQueue.length}
                {kindFilter !== "all" && ` · Filtered: ${CONTENT_KIND_META[kindFilter].label}`}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={orderedQueue.length <= 1}
                  onClick={() =>
                    setCursorIdx(
                      (i) => (i - 1 + orderedQueue.length) % orderedQueue.length
                    )
                  }
                  title="Previous item (A or ←)"
                  className="p-1 rounded-md hover:bg-zinc-200/70 dark:hover:bg-zinc-800 disabled:opacity-35 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={orderedQueue.length <= 1}
                  onClick={() =>
                    setCursorIdx((i) => (i + 1) % orderedQueue.length)
                  }
                  title="Skip to next item (D or →)"
                  className="p-1 rounded-md hover:bg-zinc-200/70 dark:hover:bg-zinc-800 disabled:opacity-35 cursor-pointer"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <BookmarkCard
              bookmark={currentBookmark}
              projects={projects}
              noteInputRef={noteInputRef}
              onUpdateNote={onUpdateNote}
              onOpenProjectPicker={() => setProjectPickerOpen(true)}
              onSelectProject={onSelectProject}
            />
          </div>
        ) : (
          <div className="my-auto text-center text-sm text-zinc-500">
            No bookmarks match this filter.{" "}
            <button
              type="button"
              onClick={() => setKindFilter("all")}
              className="text-blue-500 hover:underline cursor-pointer"
            >
              Show all
            </button>
          </div>
        )}
      </div>

      {/* Bottom Keyboard-First Action Dock */}
      {currentBookmark && !sprintGoalHit && (
        <footer className="shrink-0 px-4 py-3.5 border-t border-zinc-200 dark:border-zinc-800/80 bg-white/90 dark:bg-[#0f0f13]/95 backdrop-blur-md">
          <div className="max-w-2xl mx-auto flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() =>
                onTriage(currentBookmark.id, "done", { recordSprint: true })
              }
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-semibold transition-colors cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>Done</span>
              <kbd className="kbd border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                E
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => setProjectPickerOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
            >
              <FolderPlus className="w-4 h-4" />
              <span>Project</span>
              <kbd className="kbd border-blue-400/40 bg-blue-500/40 text-white">
                F
              </kbd>
            </button>

            <button
              type="button"
              onClick={() =>
                onTriage(currentBookmark.id, "reference", { recordSprint: true })
              }
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700/80 bg-zinc-100/70 dark:bg-zinc-800/70 hover:bg-zinc-200/70 dark:hover:bg-zinc-800 text-zinc-800 dark:text-zinc-100 text-xs font-semibold transition-colors cursor-pointer"
            >
              <BookmarkCheck className="w-4 h-4 text-sky-500" />
              <span>Reference</span>
              <kbd className="kbd border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300">
                R
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => setSnoozeOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700/80 bg-zinc-100/70 dark:bg-zinc-800/70 hover:bg-zinc-200/70 dark:hover:bg-zinc-800 text-zinc-800 dark:text-zinc-100 text-xs font-semibold transition-colors cursor-pointer"
            >
              <Clock className="w-4 h-4 text-amber-500" />
              <span>Snooze</span>
              <kbd className="kbd border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300">
                S
              </kbd>
            </button>

            <button
              type="button"
              onClick={() =>
                onTriage(currentBookmark.id, "discarded", { recordSprint: true })
              }
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:border-rose-500/30 hover:bg-rose-500/10 text-zinc-600 dark:text-zinc-400 hover:text-rose-600 dark:hover:text-rose-300 text-xs font-semibold transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Discard</span>
              <kbd className="kbd border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400">
                X
              </kbd>
            </button>

            <a
              href={currentBookmark.url}
              target="_blank"
              rel="noopener noreferrer"
              title="Open original post on X (W)"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800/70 text-xs font-medium transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <kbd className="kbd border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400">
                W
              </kbd>
            </a>
          </div>
        </footer>
      )}

      {/* Modals */}
      {projectPickerOpen && currentBookmark && (
        <ProjectPickerModal
          bookmark={currentBookmark}
          projects={projects}
          onClose={() => setProjectPickerOpen(false)}
          onCreateProject={onCreateProject}
          onConfirm={(projectIds, lane, clearFromInbox) =>
            onAssignProjects(currentBookmark.id, projectIds, lane, {
              clearFromInbox,
              recordSprint: true,
            })
          }
        />
      )}

      {snoozeOpen && currentBookmark && (
        <SnoozePopover
          onClose={() => setSnoozeOpen(false)}
          onSelect={(iso, label) => {
            setSnoozeOpen(false);
            onTriage(currentBookmark.id, "snoozed", {
              snoozedUntil: iso,
              recordSprint: true,
              undoLabel: label,
            });
          }}
        />
      )}
    </div>
  );
}
