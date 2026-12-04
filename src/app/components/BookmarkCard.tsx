import { type RefObject, useEffect, useState } from "react";
import {
  BadgeCheck,
  Code2,
  Copy,
  Check,
  ExternalLink,
  FileText,
  FolderPlus,
  Heart,
  MessageCircle,
  Play,
  Repeat2,
  StickyNote,
  X,
} from "lucide-react";
import type { Bookmark, Project } from "../../types/models";
import { exportBookmarkToMarkdown } from "../../export/markdown";
import { sanitizeHttpUrl } from "../../utils/url";
import {
  CONTENT_KIND_META,
  PROJECT_COLORS,
  PROJECT_LANES,
  formatCompactNumber,
  formatRelativeTime,
} from "../utils/format";

interface BookmarkCardProps {
  bookmark: Bookmark;
  projects: Project[];
  noteInputRef?: RefObject<HTMLTextAreaElement | null>;
  compact?: boolean;
  onUpdateNote: (id: string, note: string) => void;
  onOpenProjectPicker: () => void;
  onSelectProject?: (projectId: string) => void;
}

const URL_REGEX = /(https?:\/\/[^\s]+)/g;

function renderLinkedText(text: string) {
  const parts = text.split(URL_REGEX);
  return parts.map((part, idx) => {
    const safeHref = sanitizeHttpUrl(part);
    if (safeHref) {
      const cleanDisplay = part.replace(/^https?:\/\/(?:www\.)?/, "");
      const truncated =
        cleanDisplay.length > 48
          ? `${cleanDisplay.slice(0, 45)}...`
          : cleanDisplay;
      return (
        <a
          key={idx}
          href={safeHref}
          target="_blank"
          rel="noopener noreferrer"
          className="text-blue-600 dark:text-blue-400 hover:underline break-all"
        >
          {truncated}
        </a>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function BookmarkCard({
  bookmark,
  projects,
  noteInputRef,
  compact = false,
  onUpdateNote,
  onOpenProjectPicker,
  onSelectProject,
}: BookmarkCardProps) {
  const [draftNote, setDraftNote] = useState(bookmark.note);
  const [articleExpanded, setArticleExpanded] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [copiedMd, setCopiedMd] = useState(false);

  useEffect(() => {
    setDraftNote(bookmark.note);
    setArticleExpanded(false);
    setLightboxUrl(null);
  }, [bookmark.id]);

  useEffect(() => {
    if (draftNote === bookmark.note) return;
    const timer = window.setTimeout(() => {
      onUpdateNote(bookmark.id, draftNote);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [draftNote, bookmark.id, bookmark.note, onUpdateNote]);

  const kindMeta = CONTENT_KIND_META[bookmark.contentKind] ?? CONTENT_KIND_META.post;
  const attachedProjects = bookmark.projectIds
    .map((pid) => projects.find((p) => p.id === pid))
    .filter((p): p is Project => Boolean(p));

  const laneLabel = PROJECT_LANES.find(
    (l) => l.key === bookmark.projectLane
  )?.label;

  const commitNote = () => {
    if (draftNote !== bookmark.note) {
      onUpdateNote(bookmark.id, draftNote);
    }
  };

  const handleCopyMarkdown = async () => {
    const md = exportBookmarkToMarkdown(
      { ...bookmark, note: draftNote },
      attachedProjects.map((p) => p.name)
    );
    await navigator.clipboard.writeText(md);
    setCopiedMd(true);
    window.setTimeout(() => setCopiedMd(false), 1800);
  };

  const initials = (bookmark.authorName || bookmark.authorHandle || "?")
    .slice(0, 2)
    .toUpperCase();
  const safeBookmarkUrl = sanitizeHttpUrl(bookmark.url);
  const safeAvatarUrl = sanitizeHttpUrl(bookmark.authorAvatarUrl);
  const safeArticleCoverUrl = sanitizeHttpUrl(bookmark.article?.coverImageUrl);
  const safeQuotedUrl = sanitizeHttpUrl(bookmark.quotedTweet?.url);
  const safeQuotedMediaUrl = sanitizeHttpUrl(
    bookmark.quotedTweet?.mediaPreviewUrl
  );

  return (
    <>
      <article
        className={`rounded-2xl border border-zinc-200 dark:border-zinc-800/90 bg-white dark:bg-[#141418] shadow-sm transition-colors ${
          compact ? "p-4" : "p-6"
        }`}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 mb-3.5">
          <div className="flex items-center gap-3 min-w-0">
            {safeAvatarUrl ? (
              <img
                src={safeAvatarUrl}
                alt={bookmark.authorName}
                referrerPolicy="no-referrer"
                className="w-10 h-10 rounded-full object-cover bg-zinc-200 dark:bg-zinc-800 shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-full bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-semibold text-xs flex items-center justify-center shrink-0">
                {initials}
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-semibold text-sm text-zinc-900 dark:text-zinc-100 truncate">
                  {bookmark.authorName}
                </span>
                {bookmark.authorVerified && (
                  <BadgeCheck className="w-4 h-4 text-blue-500 shrink-0" />
                )}
                <span className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                  @{bookmark.authorHandle}
                </span>
                <span className="text-xs text-zinc-400 dark:text-zinc-600">·</span>
                <span className="text-xs text-zinc-500 dark:text-zinc-400">
                  {formatRelativeTime(bookmark.createdAt)}
                </span>
              </div>
              {bookmark.repostedByHandle && (
                <div className="text-[11px] text-zinc-500 flex items-center gap-1 mt-0.5">
                  <Repeat2 className="w-3 h-3" />
                  Reposted by @{bookmark.repostedByHandle}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {bookmark.isSample && (
              <span className="px-2 py-0.5 rounded-full text-[11px] font-medium border border-zinc-300 dark:border-zinc-700 text-zinc-500 dark:text-zinc-400">
                Sample
              </span>
            )}
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${kindMeta.className}`}
            >
              {kindMeta.label}
            </span>
            <button
              type="button"
              onClick={() => void handleCopyMarkdown()}
              title="Copy bookmark as Markdown"
              className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800/80 transition-colors cursor-pointer"
            >
              {copiedMd ? (
                <Check className="w-3.5 h-3.5 text-emerald-500" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>
            {safeBookmarkUrl && (
              <a
                href={safeBookmarkUrl}
                target="_blank"
                rel="noopener noreferrer"
                title="Open original post on X (W)"
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800/80 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>

        {/* Tweet Text */}
        {bookmark.text && (
          <div
            className={`whitespace-pre-wrap break-words text-zinc-800 dark:text-zinc-100 leading-relaxed ${
              compact ? "text-[14px]" : "text-[15.5px]"
            }`}
          >
            {renderLinkedText(bookmark.text)}
          </div>
        )}

        {/* Native X Article Block */}
        {bookmark.article && (
          <div className="mt-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/60 overflow-hidden">
            {safeArticleCoverUrl && (
              <img
                src={safeArticleCoverUrl}
                alt={bookmark.article.title}
                referrerPolicy="no-referrer"
                className="w-full max-h-52 object-cover"
              />
            )}
            <div className="p-4">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-sky-600 dark:text-sky-400 mb-1">
                <FileText className="w-3.5 h-3.5" />
                X Article
              </div>
              <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-50 mb-1.5">
                {bookmark.article.title}
              </h3>
              {(bookmark.article.bodyText || bookmark.article.previewText) && (
                <div className="text-sm text-zinc-600 dark:text-zinc-300 whitespace-pre-wrap leading-relaxed">
                  {articleExpanded || !bookmark.article.bodyText
                    ? bookmark.article.bodyText ?? bookmark.article.previewText
                    : bookmark.article.previewText ??
                      bookmark.article.bodyText.slice(0, 260) + "..."}
                </div>
              )}
              {bookmark.article.bodyText &&
                bookmark.article.bodyText.length >
                  (bookmark.article.previewText?.length ?? 260) && (
                  <button
                    type="button"
                    onClick={() => setArticleExpanded((v) => !v)}
                    className="mt-2 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    {articleExpanded ? "Show less" : "Read more"}
                  </button>
                )}
            </div>
          </div>
        )}

        {/* Media Gallery */}
        {bookmark.media.length > 0 && (
          <div
            className={`mt-4 grid gap-2 ${
              bookmark.media.length === 1 ? "grid-cols-1" : "grid-cols-2"
            }`}
          >
            {bookmark.media.map((item, idx) => {
              const safePreviewUrl = sanitizeHttpUrl(item.previewUrl);
              const safeItemUrl = sanitizeHttpUrl(item.url) ?? safePreviewUrl;
              if (!safePreviewUrl) return null;
              return (
              <div
                key={idx}
                className="relative rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 group"
              >
                {item.type === "photo" ? (
                  <button
                    type="button"
                    onClick={() => safeItemUrl && setLightboxUrl(safeItemUrl)}
                    className="block w-full cursor-zoom-in"
                  >
                    <img
                      src={safePreviewUrl}
                      alt={item.altText ?? "Attached media"}
                      referrerPolicy="no-referrer"
                      className={`w-full object-cover ${
                        bookmark.media.length === 1 ? "max-h-96" : "h-48"
                      }`}
                    />
                  </button>
                ) : (
                  <a
                    href={safeBookmarkUrl ?? "#"}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block relative"
                  >
                    <img
                      src={safePreviewUrl}
                      alt={item.altText ?? "Video thumbnail"}
                      referrerPolicy="no-referrer"
                      className={`w-full object-cover opacity-90 group-hover:opacity-100 transition-opacity ${
                        bookmark.media.length === 1 ? "max-h-96" : "h-48"
                      }`}
                    />
                    <div className="absolute inset-0 flex items-center justify-center bg-black/25">
                      <div className="w-12 h-12 rounded-full bg-black/70 text-white flex items-center justify-center backdrop-blur-sm border border-white/20">
                        <Play className="w-5 h-5 fill-current ml-0.5" />
                      </div>
                    </div>
                  </a>
                )}
                {item.altText && (
                  <div className="px-2.5 py-1.5 text-[11px] text-zinc-500 dark:text-zinc-400 border-t border-zinc-200 dark:border-zinc-800/80 line-clamp-2">
                    ALT: {item.altText}
                  </div>
                )}
              </div>
              );
            })}
          </div>
        )}

        {/* Quoted Tweet */}
        {bookmark.quotedTweet && safeQuotedUrl && (
          <a
            href={safeQuotedUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 block rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 p-3.5 hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors"
          >
            <div className="flex items-center gap-1.5 text-xs mb-1.5">
              <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                {bookmark.quotedTweet.authorName}
              </span>
              <span className="text-zinc-500">
                @{bookmark.quotedTweet.authorHandle}
              </span>
              {bookmark.quotedTweet.createdAt && (
                <>
                  <span className="text-zinc-400">·</span>
                  <span className="text-zinc-500">
                    {formatRelativeTime(bookmark.quotedTweet.createdAt)}
                  </span>
                </>
              )}
            </div>
            <p className="text-sm text-zinc-700 dark:text-zinc-300 whitespace-pre-wrap leading-relaxed line-clamp-5">
              {bookmark.quotedTweet.text}
            </p>
            {safeQuotedMediaUrl && (
              <img
                src={safeQuotedMediaUrl}
                alt="Quoted media"
                referrerPolicy="no-referrer"
                className="mt-2.5 rounded-lg max-h-44 object-cover border border-zinc-200 dark:border-zinc-800"
              />
            )}
          </a>
        )}

        {/* Extracted Links Strip */}
        {bookmark.links.length > 0 && (
          <div className="mt-4 space-y-2">
            {bookmark.links.map((link, idx) => {
              const safeLinkUrl = sanitizeHttpUrl(link.url);
              if (!safeLinkUrl) return null;
              const safeThumbUrl = sanitizeHttpUrl(link.thumbnailUrl);
              const isCode =
                link.domain === "github.com" ||
                link.domain === "gitlab.com" ||
                link.domain === "npmjs.com";
              return (
                <a
                  key={idx}
                  href={safeLinkUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/60 p-3 hover:border-blue-500/40 hover:bg-blue-500/[0.04] transition-colors group"
                >
                  {safeThumbUrl ? (
                    <img
                      src={safeThumbUrl}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="w-14 h-14 rounded-lg object-cover shrink-0 bg-zinc-200 dark:bg-zinc-800"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-lg bg-zinc-200/80 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 flex items-center justify-center shrink-0">
                      {isCode ? (
                        <Code2 className="w-4 h-4 text-emerald-500" />
                      ) : (
                        <ExternalLink className="w-4 h-4 text-blue-500" />
                      )}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 truncate">
                      {link.domain || link.displayUrl}
                    </div>
                    <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 truncate">
                      {link.title || link.displayUrl}
                    </div>
                    {link.description && (
                      <div className="text-xs text-zinc-500 dark:text-zinc-400 line-clamp-1 mt-0.5">
                        {link.description}
                      </div>
                    )}
                  </div>
                </a>
              );
            })}
          </div>
        )}

        {/* Metrics + Projects Row */}
        <div className="mt-4 pt-3.5 border-t border-zinc-100 dark:border-zinc-800/80 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {attachedProjects.map((project) => {
              const palette =
                PROJECT_COLORS[project.color] ?? PROJECT_COLORS.blue;
              return (
                <button
                  key={project.id}
                  type="button"
                  onClick={() =>
                    onSelectProject
                      ? onSelectProject(project.id)
                      : onOpenProjectPicker()
                  }
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border cursor-pointer hover:opacity-85 transition-opacity ${palette.badge}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${palette.dot}`} />
                  <span>{project.name}</span>
                  {laneLabel && (
                    <span className="opacity-70 text-[11px]">· {laneLabel}</span>
                  )}
                </button>
              );
            })}
            <button
              type="button"
              onClick={onOpenProjectPicker}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border border-dashed border-zinc-300 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:border-zinc-400 dark:hover:border-zinc-600 transition-colors cursor-pointer"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              <span>
                {attachedProjects.length > 0 ? "Edit projects" : "Add to project"}
              </span>
            </button>
          </div>

          {bookmark.metrics && (
            <div className="flex items-center gap-3 text-[11px] text-zinc-400 dark:text-zinc-500 tabular-nums">
              <span className="inline-flex items-center gap-1">
                <Heart className="w-3 h-3" />
                {formatCompactNumber(bookmark.metrics.likes)}
              </span>
              <span className="inline-flex items-center gap-1">
                <Repeat2 className="w-3 h-3" />
                {formatCompactNumber(bookmark.metrics.retweets)}
              </span>
              <span className="inline-flex items-center gap-1">
                <MessageCircle className="w-3 h-3" />
                {formatCompactNumber(bookmark.metrics.replies)}
              </span>
            </div>
          )}
        </div>

        {/* Inline Personal Note */}
        <div className="mt-3">
          <div className="relative rounded-xl border border-zinc-200 dark:border-zinc-800/90 bg-zinc-50/70 dark:bg-zinc-900/50 focus-within:border-blue-500/60 focus-within:ring-2 focus-within:ring-blue-500/15 transition-all">
            <div className="flex items-start gap-2 px-3 py-2.5">
              <StickyNote className="w-3.5 h-3.5 text-zinc-400 mt-1 shrink-0" />
              <textarea
                ref={noteInputRef}
                value={draftNote}
                onChange={(e) => setDraftNote(e.target.value)}
                onBlur={commitNote}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    commitNote();
                    e.currentTarget.blur();
                  } else if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                    commitNote();
                    e.currentTarget.blur();
                  }
                }}
                rows={compact ? 1 : 2}
                placeholder={
                  noteInputRef ? "Add a note... (press C)" : "Add a note..."
                }
                className="w-full bg-transparent text-xs sm:text-[13px] text-zinc-800 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none resize-none leading-relaxed"
              />
            </div>
          </div>
        </div>
      </article>

      {/* Lightbox */}
      {lightboxUrl && (
        <div
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-6 cursor-zoom-out"
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            className="absolute top-4 right-4 p-2 rounded-full bg-zinc-900/90 text-zinc-200 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxUrl}
            alt="Zoomed media"
            referrerPolicy="no-referrer"
            className="max-w-full max-h-[90vh] rounded-xl shadow-2xl"
          />
        </div>
      )}
    </>
  );
}
