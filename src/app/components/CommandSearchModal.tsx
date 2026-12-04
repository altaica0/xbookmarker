import { useEffect, useMemo, useRef, useState } from "react";
import { ExternalLink, FolderKanban, Inbox, Search, X } from "lucide-react";
import type { Bookmark, BookmarkStatus, Project } from "../../types/models";
import { CONTENT_KIND_META, PROJECT_COLORS } from "../utils/format";
import { sanitizeHttpUrl } from "../../utils/url";

const STATUS_LABELS: Record<BookmarkStatus, string> = {
  inbox: "Queue",
  reference: "References",
  snoozed: "Snoozed",
  done: "Done",
  discarded: "Discarded",
};

interface CommandSearchModalProps {
  bookmarks: Bookmark[];
  projects: Project[];
  onClose: () => void;
  onSelectProject: (projectId: string) => void;
  onReturnToQueue: (bookmarkId: string) => void;
}

export function CommandSearchModal({
  bookmarks,
  projects,
  onClose,
  onSelectProject,
  onReturnToQueue,
}: CommandSearchModalProps) {
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const { matchedProjects, matchedBookmarks } = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return {
        matchedProjects: projects.filter((p) => !p.archived).slice(0, 4),
        matchedBookmarks: bookmarks.slice(0, 8),
      };
    }

    const mp = projects.filter(
      (p) =>
        !p.archived &&
        (p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q))
    );

    const mb = bookmarks
      .filter(
        (b) =>
          b.text.toLowerCase().includes(q) ||
          b.note.toLowerCase().includes(q) ||
          b.authorName.toLowerCase().includes(q) ||
          b.authorHandle.toLowerCase().includes(q) ||
          (b.article?.title.toLowerCase().includes(q) ?? false) ||
          b.links.some(
            (l) =>
              l.url.toLowerCase().includes(q) ||
              l.domain.toLowerCase().includes(q) ||
              (l.title?.toLowerCase().includes(q) ?? false)
          ) ||
          b.hashtags.some((h) => h.toLowerCase().includes(q))
      )
      .slice(0, 20);

    return { matchedProjects: mp, matchedBookmarks: mb };
  }, [bookmarks, projects, query]);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-start justify-center pt-[10vh] px-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#141418] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-zinc-200 dark:border-zinc-800">
          <Search className="w-4 h-4 text-zinc-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search all bookmarks, notes, @handles, links, or projects..."
            className="flex-1 bg-transparent text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[65vh] overflow-y-auto p-3 space-y-4">
          {matchedProjects.length > 0 && (
            <div>
              <div className="px-2 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
                <FolderKanban className="w-3.5 h-3.5" />
                Projects
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {matchedProjects.map((p) => {
                  const palette = PROJECT_COLORS[p.color] ?? PROJECT_COLORS.blue;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        onSelectProject(p.id);
                        onClose();
                      }}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800/80 text-left transition-colors cursor-pointer"
                    >
                      <span
                        className={`w-2.5 h-2.5 rounded-full shrink-0 ${palette.dot}`}
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                          {p.name}
                        </div>
                        {p.description && (
                          <div className="text-[11px] text-zinc-500 truncate">
                            {p.description}
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <div className="px-2 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Bookmarks ({matchedBookmarks.length})
            </div>
            {matchedBookmarks.length === 0 ? (
              <div className="py-8 text-center text-xs text-zinc-500">
                No matching bookmarks found.
              </div>
            ) : (
              <div className="space-y-1">
                {matchedBookmarks.map((b) => {
                  const kind = CONTENT_KIND_META[b.contentKind];
                  return (
                    <div
                      key={b.id}
                      className="flex items-start justify-between gap-3 px-3 py-2.5 rounded-xl hover:bg-zinc-100/80 dark:hover:bg-zinc-800/60 transition-colors"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 text-xs mb-0.5 flex-wrap">
                          <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                            @{b.authorHandle}
                          </span>
                          <span
                            className={`px-1.5 py-0.2 rounded text-[10px] font-medium border ${kind.className}`}
                          >
                            {kind.shortLabel}
                          </span>
                          <span className="text-[10px] uppercase tracking-wider text-zinc-400">
                            {STATUS_LABELS[b.status]}
                          </span>
                        </div>
                        {b.note && (
                          <div className="text-xs text-blue-600 dark:text-blue-400 truncate mb-0.5">
                            Note: {b.note}
                          </div>
                        )}
                        <div className="text-xs text-zinc-600 dark:text-zinc-300 line-clamp-2">
                          {b.article?.title || b.text || b.links[0]?.url}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0 pt-0.5">
                        {b.status !== "inbox" && (
                          <button
                            type="button"
                            onClick={() => {
                              onReturnToQueue(b.id);
                              onClose();
                            }}
                            title="Move back to Queue"
                            className="p-1.5 rounded-lg text-zinc-400 hover:text-blue-500 hover:bg-blue-500/10 cursor-pointer"
                          >
                            <Inbox className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {sanitizeHttpUrl(b.url) && (
                          <a
                            href={sanitizeHttpUrl(b.url)}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Open on X"
                            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/70 dark:hover:bg-zinc-700"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
