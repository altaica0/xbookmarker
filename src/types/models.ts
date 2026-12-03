export type BookmarkStatus =
  | "inbox"
  | "snoozed"
  | "reference"
  | "done"
  | "discarded";

export type ProjectLane = "to-try" | "inspiration" | "reference" | "using";

export type ContentKind =
  | "github"
  | "article"
  | "video"
  | "visual"
  | "thread"
  | "note"
  | "post";

export type QueueOrder = "newest" | "oldest" | "shuffle";

export type ThemePreference = "system" | "dark" | "light";

export type SprintSize = 5 | 10 | 20 | 0;

export interface MediaItem {
  type: "photo" | "video" | "animated_gif";
  url: string;
  previewUrl: string;
  altText?: string;
  width?: number;
  height?: number;
}

export interface ExtractedLink {
  url: string;
  displayUrl: string;
  domain: string;
  title?: string;
  description?: string;
  thumbnailUrl?: string;
}

export interface QuotedTweetSnapshot {
  id: string;
  url: string;
  authorName: string;
  authorHandle: string;
  authorAvatarUrl?: string;
  text: string;
  createdAt?: string;
  mediaPreviewUrl?: string;
}

export interface ArticleSnapshot {
  title: string;
  previewText?: string;
  bodyText?: string;
  coverImageUrl?: string;
}

export interface TweetMetrics {
  likes: number;
  retweets: number;
  replies: number;
  bookmarks?: number;
  views?: number;
}

export interface CapturedBookmarkInput {
  id: string;
  url: string;
  authorName: string;
  authorHandle: string;
  authorAvatarUrl?: string;
  authorVerified?: boolean;
  repostedByHandle?: string;
  text: string;
  createdAt: string;
  sortIndex: string;
  media: MediaItem[];
  links: ExtractedLink[];
  quotedTweet?: QuotedTweetSnapshot;
  article?: ArticleSnapshot;
  metrics?: TweetMetrics;
  hashtags: string[];
  isLongNote?: boolean;
  contentKind: ContentKind;
  isSample?: boolean;
}

export interface Bookmark extends CapturedBookmarkInput {
  capturedAt: string;
  status: BookmarkStatus;
  snoozedUntil?: string;
  projectIds: string[];
  projectLane?: ProjectLane;
  note: string;
  tags: string[];
  triagedAt?: string;
  updatedAt: string;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  color: ProjectColorKey;
  archived: boolean;
  isSample?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type ProjectColorKey =
  | "blue"
  | "violet"
  | "emerald"
  | "amber"
  | "rose"
  | "cyan"
  | "orange"
  | "zinc";

export interface SyncMeta {
  lastSyncAt?: string;
  lastSyncAddedCount: number;
  lastSyncSeenCount: number;
  totalCapturedEver: number;
}

export interface UserSettings {
  sprintSize: SprintSize;
  queueOrder: QueueOrder;
  theme: ThemePreference;
}

export interface UpsertBatchResult {
  added: number;
  updated: number;
  totalInbox: number;
  totalBookmarks: number;
}

export interface ExportBackupPayload {
  schemaVersion: 1;
  exportedAt: string;
  app: "xbookmarker";
  bookmarks: Bookmark[];
  projects: Project[];
  settings: UserSettings;
  syncMeta: SyncMeta;
}

export type RuntimeMessage =
  | {
      type: "XBOOKMARKER_RAW_GRAPHQL";
      payload: unknown;
      sourceUrl?: string;
    }
  | {
      type: "XBOOKMARKER_OPEN_APP";
    }
  | {
      type: "XBOOKMARKER_OPEN_X_BOOKMARKS";
    }
  | {
      type: "XBOOKMARKER_GET_STATS";
    }
  | {
      type: "XBOOKMARKER_DATA_CHANGED";
      summary?: UpsertBatchResult;
    }
  | {
      type: "XBOOKMARKER_SYNC_PROGRESS";
      added: number;
      updated: number;
      totalInbox: number;
      totalBookmarks: number;
    };
