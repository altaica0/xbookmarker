import type {
  ArticleSnapshot,
  Bookmark,
  BookmarkStatus,
  ContentKind,
  ExportBackupPayload,
  ExtractedLink,
  MediaItem,
  Project,
  ProjectColorKey,
  ProjectLane,
  QuotedTweetSnapshot,
} from "../types/models";
import { sanitizeHttpUrl } from "../utils/url";

const VALID_STATUSES = new Set<BookmarkStatus>([
  "inbox",
  "snoozed",
  "reference",
  "done",
  "discarded",
]);

const VALID_CONTENT_KINDS = new Set<ContentKind>([
  "github",
  "article",
  "video",
  "visual",
  "thread",
  "note",
  "post",
]);

const VALID_LANES = new Set<ProjectLane>([
  "to-try",
  "inspiration",
  "reference",
  "using",
]);

const VALID_PROJECT_COLORS = new Set<ProjectColorKey>([
  "blue",
  "violet",
  "emerald",
  "amber",
  "rose",
  "cyan",
  "orange",
  "zinc",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

function sanitizeMedia(raw: unknown): MediaItem[] {
  if (!Array.isArray(raw)) return [];
  const items: MediaItem[] = [];
  for (const entry of raw) {
    if (!isRecord(entry)) continue;
    const url = sanitizeHttpUrl(entry.url);
    const previewUrl = sanitizeHttpUrl(entry.previewUrl);
    if (!url || !previewUrl) continue;
    const type =
      entry.type === "video" || entry.type === "animated_gif"
        ? entry.type
        : "photo";
    items.push({
      type,
      url,
      previewUrl,
      altText: typeof entry.altText === "string" ? entry.altText : undefined,
      width: typeof entry.width === "number" ? entry.width : undefined,
      height: typeof entry.height === "number" ? entry.height : undefined,
    });
  }
  return items;
}

function sanitizeLinks(raw: unknown): ExtractedLink[] {
  if (!Array.isArray(raw)) return [];
  const links: ExtractedLink[] = [];
  for (const entry of raw) {
    if (!isRecord(entry)) continue;
    const url = sanitizeHttpUrl(entry.url);
    if (!url) continue;
    links.push({
      url,
      displayUrl:
        typeof entry.displayUrl === "string" && entry.displayUrl.length > 0
          ? entry.displayUrl
          : url,
      domain: typeof entry.domain === "string" ? entry.domain : "",
      title: typeof entry.title === "string" ? entry.title : undefined,
      description:
        typeof entry.description === "string" ? entry.description : undefined,
      thumbnailUrl: sanitizeHttpUrl(entry.thumbnailUrl),
    });
  }
  return links;
}

function sanitizeQuotedTweet(raw: unknown): QuotedTweetSnapshot | undefined {
  if (!isRecord(raw)) return undefined;
  const id = typeof raw.id === "string" ? raw.id : "";
  const url = sanitizeHttpUrl(raw.url);
  if (!id || !url) return undefined;
  return {
    id,
    url,
    authorName:
      typeof raw.authorName === "string" ? raw.authorName : "Unknown Author",
    authorHandle:
      typeof raw.authorHandle === "string" ? raw.authorHandle : "unknown",
    authorAvatarUrl: sanitizeHttpUrl(raw.authorAvatarUrl),
    text: typeof raw.text === "string" ? raw.text : "",
    createdAt: typeof raw.createdAt === "string" ? raw.createdAt : undefined,
    mediaPreviewUrl: sanitizeHttpUrl(raw.mediaPreviewUrl),
  };
}

function sanitizeArticle(raw: unknown): ArticleSnapshot | undefined {
  if (!isRecord(raw)) return undefined;
  const title = typeof raw.title === "string" ? raw.title : "";
  if (!title) return undefined;
  return {
    title,
    previewText:
      typeof raw.previewText === "string" ? raw.previewText : undefined,
    bodyText: typeof raw.bodyText === "string" ? raw.bodyText : undefined,
    coverImageUrl: sanitizeHttpUrl(raw.coverImageUrl),
  };
}

function sanitizeBookmark(raw: unknown): Bookmark {
  if (!isRecord(raw)) {
    throw new Error("Backup contains an invalid bookmark entry.");
  }
  const id = typeof raw.id === "string" ? raw.id.trim() : "";
  const url = sanitizeHttpUrl(raw.url);
  if (!id || !url) {
    throw new Error("Backup contains a bookmark with a missing ID or invalid URL.");
  }
  const now = new Date().toISOString();
  const status = VALID_STATUSES.has(raw.status as BookmarkStatus)
    ? (raw.status as BookmarkStatus)
    : "inbox";
  const contentKind = VALID_CONTENT_KINDS.has(raw.contentKind as ContentKind)
    ? (raw.contentKind as ContentKind)
    : "post";
  const projectLane = VALID_LANES.has(raw.projectLane as ProjectLane)
    ? (raw.projectLane as ProjectLane)
    : undefined;

  return {
    id,
    url,
    authorName:
      typeof raw.authorName === "string" ? raw.authorName : "Unknown Author",
    authorHandle:
      typeof raw.authorHandle === "string" ? raw.authorHandle : "unknown",
    authorAvatarUrl: sanitizeHttpUrl(raw.authorAvatarUrl),
    authorVerified:
      typeof raw.authorVerified === "boolean" ? raw.authorVerified : undefined,
    repostedByHandle:
      typeof raw.repostedByHandle === "string"
        ? raw.repostedByHandle
        : undefined,
    text: typeof raw.text === "string" ? raw.text : "",
    createdAt: typeof raw.createdAt === "string" ? raw.createdAt : now,
    sortIndex: typeof raw.sortIndex === "string" ? raw.sortIndex : "",
    media: sanitizeMedia(raw.media),
    links: sanitizeLinks(raw.links),
    quotedTweet: sanitizeQuotedTweet(raw.quotedTweet),
    article: sanitizeArticle(raw.article),
    metrics: isRecord(raw.metrics)
      ? {
          likes: typeof raw.metrics.likes === "number" ? raw.metrics.likes : 0,
          retweets:
            typeof raw.metrics.retweets === "number" ? raw.metrics.retweets : 0,
          replies:
            typeof raw.metrics.replies === "number" ? raw.metrics.replies : 0,
          bookmarks:
            typeof raw.metrics.bookmarks === "number"
              ? raw.metrics.bookmarks
              : undefined,
          views:
            typeof raw.metrics.views === "number"
              ? raw.metrics.views
              : undefined,
        }
      : undefined,
    hashtags: asStringArray(raw.hashtags),
    isLongNote:
      typeof raw.isLongNote === "boolean" ? raw.isLongNote : undefined,
    contentKind,
    isSample: typeof raw.isSample === "boolean" ? raw.isSample : undefined,
    capturedAt: typeof raw.capturedAt === "string" ? raw.capturedAt : now,
    status,
    snoozedUntil:
      typeof raw.snoozedUntil === "string" ? raw.snoozedUntil : undefined,
    projectIds: asStringArray(raw.projectIds),
    projectLane,
    note: typeof raw.note === "string" ? raw.note : "",
    tags: asStringArray(raw.tags),
    triagedAt: typeof raw.triagedAt === "string" ? raw.triagedAt : undefined,
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : now,
  };
}

function sanitizeProject(raw: unknown): Project {
  if (!isRecord(raw)) {
    throw new Error("Backup contains an invalid project entry.");
  }
  const id = typeof raw.id === "string" ? raw.id.trim() : "";
  const name = typeof raw.name === "string" ? raw.name.trim() : "";
  if (!id || !name) {
    throw new Error("Backup contains a project with a missing ID or name.");
  }
  const now = new Date().toISOString();
  const color = VALID_PROJECT_COLORS.has(raw.color as ProjectColorKey)
    ? (raw.color as ProjectColorKey)
    : "blue";

  return {
    id,
    name,
    description: typeof raw.description === "string" ? raw.description : "",
    color,
    archived: Boolean(raw.archived),
    isSample: typeof raw.isSample === "boolean" ? raw.isSample : undefined,
    createdAt: typeof raw.createdAt === "string" ? raw.createdAt : now,
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : now,
  };
}

export function validateBackupPayload(raw: unknown): ExportBackupPayload {
  if (!isRecord(raw)) {
    throw new Error("Backup file is not a valid JSON object.");
  }
  if (raw.app !== "xbookmarker" || raw.schemaVersion !== 1) {
    throw new Error("Unsupported or unrecognized XBookmarker backup format.");
  }
  if (!Array.isArray(raw.bookmarks) || !Array.isArray(raw.projects)) {
    throw new Error("Backup is missing bookmarks or projects arrays.");
  }

  return {
    schemaVersion: 1,
    exportedAt:
      typeof raw.exportedAt === "string"
        ? raw.exportedAt
        : new Date().toISOString(),
    app: "xbookmarker",
    bookmarks: raw.bookmarks.map(sanitizeBookmark),
    projects: raw.projects.map(sanitizeProject),
    settings: raw.settings as ExportBackupPayload["settings"],
    syncMeta: raw.syncMeta as ExportBackupPayload["syncMeta"],
  };
}

export function downloadTextFile(
  filename: string,
  content: string,
  mimeType: string = "text/plain;charset=utf-8"
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
