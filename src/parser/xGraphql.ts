import type {
  ArticleSnapshot,
  CapturedBookmarkInput,
  ExtractedLink,
  MediaItem,
  QuotedTweetSnapshot,
  TweetMetrics,
} from "../types/models";
import { classifyContentKind, normalizeDomain } from "./classify";
import { sanitizeHttpUrl } from "../utils/url";

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asString(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function asNumber(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return undefined;
}

export function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/gi, "'");
}

function unwrapTweetResult(node: unknown): UnknownRecord | null {
  if (!isRecord(node)) return null;
  const typename = asString(node.__typename);
  if (typename === "TweetTombstone" || typename === "TweetUnavailable") {
    return null;
  }
  if (typename === "TweetWithVisibilityResults" && isRecord(node.tweet)) {
    return unwrapTweetResult(node.tweet);
  }
  if (isRecord(node.tweet) && !isRecord(node.legacy)) {
    return unwrapTweetResult(node.tweet);
  }
  if (isRecord(node.legacy) || asString(node.rest_id)) {
    return node;
  }
  return null;
}

function extractAuthor(tweet: UnknownRecord): {
  name: string;
  handle: string;
  avatarUrl?: string;
  verified: boolean;
} {
  const core = isRecord(tweet.core) ? tweet.core : undefined;
  const userResults = core && isRecord(core.user_results) ? core.user_results : undefined;
  let user = userResults && isRecord(userResults.result) ? userResults.result : undefined;

  if (user && asString(user.__typename) === "UserWithVisibilityResults" && isRecord(user.user)) {
    user = user.user;
  }

  const userCore = user && isRecord(user.core) ? user.core : undefined;
  const userLegacy = user && isRecord(user.legacy) ? user.legacy : undefined;
  const userAvatar = user && isRecord(user.avatar) ? user.avatar : undefined;

  const name =
    asString(userCore?.name) ??
    asString(userLegacy?.name) ??
    "Unknown Author";
  const handle =
    asString(userCore?.screen_name) ??
    asString(userLegacy?.screen_name) ??
    "unknown";
  const avatarUrl = sanitizeHttpUrl(
    asString(userAvatar?.image_url) ??
      asString(userLegacy?.profile_image_url_https)
  );
  const verified = Boolean(user?.is_blue_verified || userLegacy?.verified);

  return { name, handle, avatarUrl, verified };
}

function parseTwitterDate(raw?: string): string {
  if (!raw) return new Date().toISOString();
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return new Date().toISOString();
  return parsed.toISOString();
}

function extractMedia(legacy: UnknownRecord | undefined): {
  media: MediaItem[];
  mediaShortUrls: Set<string>;
} {
  const media: MediaItem[] = [];
  const mediaShortUrls = new Set<string>();
  if (!legacy) return { media, mediaShortUrls };

  const extended = isRecord(legacy.extended_entities)
    ? legacy.extended_entities
    : undefined;
  const entities = isRecord(legacy.entities) ? legacy.entities : undefined;
  const rawList = Array.isArray(extended?.media)
    ? extended.media
    : Array.isArray(entities?.media)
      ? entities.media
      : [];

  for (const raw of rawList) {
    if (!isRecord(raw)) continue;
    const shortUrl = asString(raw.url);
    if (shortUrl) mediaShortUrls.add(shortUrl);

    const rawType = asString(raw.type) ?? "photo";
    const previewUrl = sanitizeHttpUrl(
      asString(raw.media_url_https) ?? asString(raw.media_url)
    );
    if (!previewUrl) continue;

    let bestUrl = previewUrl;
    if (
      (rawType === "video" || rawType === "animated_gif") &&
      isRecord(raw.video_info) &&
      Array.isArray(raw.video_info.variants)
    ) {
      let bestBitrate = -1;
      for (const variant of raw.video_info.variants) {
        if (!isRecord(variant)) continue;
        const contentType = asString(variant.content_type);
        const variantUrl = sanitizeHttpUrl(asString(variant.url));
        if (contentType === "video/mp4" && variantUrl) {
          const bitrate = asNumber(variant.bitrate) ?? 0;
          if (bitrate >= bestBitrate) {
            bestBitrate = bitrate;
            bestUrl = variantUrl;
          }
        }
      }
    }

    const originalInfo = isRecord(raw.original_info)
      ? raw.original_info
      : undefined;

    media.push({
      type:
        rawType === "video" || rawType === "animated_gif" ? rawType : "photo",
      url: bestUrl,
      previewUrl,
      altText: asString(raw.ext_alt_text),
      width: asNumber(originalInfo?.width),
      height: asNumber(originalInfo?.height),
    });
  }

  return { media, mediaShortUrls };
}

interface CardMetadata {
  url?: string;
  title?: string;
  description?: string;
  domain?: string;
  thumbnailUrl?: string;
}

function extractCardMetadata(tweet: UnknownRecord): CardMetadata | null {
  const card = isRecord(tweet.card) ? tweet.card : undefined;
  if (!card) return null;
  const cardLegacy = isRecord(card.legacy) ? card.legacy : card;
  const rawBindings = cardLegacy.binding_values;
  const map = new Map<string, UnknownRecord>();

  if (Array.isArray(rawBindings)) {
    for (const item of rawBindings) {
      if (!isRecord(item)) continue;
      const key = asString(item.key);
      if (key && isRecord(item.value)) {
        map.set(key, item.value);
      }
    }
  } else if (isRecord(rawBindings)) {
    for (const [key, val] of Object.entries(rawBindings)) {
      if (isRecord(val)) map.set(key, val);
    }
  }

  const getStr = (key: string): string | undefined => {
    const val = map.get(key);
    return val ? asString(val.string_value) : undefined;
  };
  const getImg = (...keys: string[]): string | undefined => {
    for (const key of keys) {
      const val = map.get(key);
      if (val && isRecord(val.image_value)) {
        const url = asString(val.image_value.url);
        if (url) return url;
      }
    }
    return undefined;
  };

  const title = getStr("title");
  const description = getStr("description");
  const domain = getStr("domain");
  const cardUrl = sanitizeHttpUrl(getStr("card_url"));
  const thumbnailUrl = sanitizeHttpUrl(
    getImg(
      "summary_photo_image_large",
      "summary_photo_image_original",
      "photo_image_full_size_large",
      "thumbnail_image_large",
      "thumbnail_image"
    )
  );

  if (!title && !description && !cardUrl) return null;
  return {
    url: cardUrl,
    title: title ? decodeHtmlEntities(title) : undefined,
    description: description ? decodeHtmlEntities(description) : undefined,
    domain,
    thumbnailUrl,
  };
}

function extractArticle(tweet: UnknownRecord): ArticleSnapshot | undefined {
  const articleWrapper = isRecord(tweet.article) ? tweet.article : undefined;
  const articleResults =
    (articleWrapper && isRecord(articleWrapper.article_results)
      ? articleWrapper.article_results
      : undefined) ??
    (isRecord(tweet.article_results) ? tweet.article_results : undefined);

  const result =
    articleResults && isRecord(articleResults.result)
      ? articleResults.result
      : undefined;
  if (!result) return undefined;

  const title = asString(result.title);
  const previewText = asString(result.preview_text);
  let bodyText = asString(result.body_text) ?? asString(result.plain_text);

  if (!bodyText && isRecord(result.content_state) && Array.isArray(result.content_state.blocks)) {
    const paragraphs: string[] = [];
    for (const block of result.content_state.blocks) {
      if (isRecord(block)) {
        const blockText = asString(block.text);
        if (blockText) paragraphs.push(blockText);
      }
    }
    if (paragraphs.length > 0) {
      bodyText = paragraphs.join("\n\n");
    }
  }

  let coverImageUrl: string | undefined;
  if (isRecord(result.cover_media) && isRecord(result.cover_media.media_info)) {
    coverImageUrl = sanitizeHttpUrl(
      asString(result.cover_media.media_info.original_img_url)
    );
  }

  if (!title && !previewText && !bodyText) return undefined;
  return {
    title: title ? decodeHtmlEntities(title) : "X Article",
    previewText: previewText ? decodeHtmlEntities(previewText) : undefined,
    bodyText: bodyText ? decodeHtmlEntities(bodyText) : undefined,
    coverImageUrl,
  };
}

interface RawUrlEntity {
  url: string;
  expandedUrl: string;
  displayUrl: string;
}

function collectUrlEntities(
  tweet: UnknownRecord,
  legacy: UnknownRecord | undefined
): RawUrlEntity[] {
  const seenShort = new Set<string>();
  const urls: RawUrlEntity[] = [];

  const pushFromArray = (arr: unknown) => {
    if (!Array.isArray(arr)) return;
    for (const item of arr) {
      if (!isRecord(item)) continue;
      const shortUrl = asString(item.url);
      const expandedUrl = sanitizeHttpUrl(
        asString(item.expanded_url) ?? shortUrl
      );
      const displayUrl = asString(item.display_url) ?? expandedUrl;
      if (!shortUrl || !expandedUrl || seenShort.has(shortUrl)) continue;
      seenShort.add(shortUrl);
      urls.push({
        url: shortUrl,
        expandedUrl,
        displayUrl: displayUrl ?? expandedUrl,
      });
    }
  };

  const noteResult = getNoteTweetResult(tweet);
  if (noteResult) {
    if (isRecord(noteResult.entity_set)) {
      pushFromArray(noteResult.entity_set.urls);
    }
    if (isRecord(noteResult.entity_payload)) {
      pushFromArray(noteResult.entity_payload.urls);
    }
  }

  if (legacy && isRecord(legacy.entities)) {
    pushFromArray(legacy.entities.urls);
  }

  return urls;
}

function getNoteTweetResult(tweet: UnknownRecord): UnknownRecord | undefined {
  const noteTweet = isRecord(tweet.note_tweet) ? tweet.note_tweet : undefined;
  const noteResults =
    noteTweet && isRecord(noteTweet.note_tweet_results)
      ? noteTweet.note_tweet_results
      : undefined;
  return noteResults && isRecord(noteResults.result)
    ? noteResults.result
    : undefined;
}

function extractHashtags(
  tweet: UnknownRecord,
  legacy: UnknownRecord | undefined
): string[] {
  const tags = new Set<string>();
  const addFrom = (arr: unknown) => {
    if (!Array.isArray(arr)) return;
    for (const item of arr) {
      if (isRecord(item)) {
        const tag = asString(item.text);
        if (tag) tags.add(tag);
      }
    }
  };

  const noteResult = getNoteTweetResult(tweet);
  if (noteResult && isRecord(noteResult.entity_set)) {
    addFrom(noteResult.entity_set.hashtags);
  }
  if (legacy && isRecord(legacy.entities)) {
    addFrom(legacy.entities.hashtags);
  }
  return Array.from(tags);
}

function buildQuotedSnapshot(node: unknown): QuotedTweetSnapshot | undefined {
  const qt = unwrapTweetResult(node);
  if (!qt) return undefined;
  const legacy = isRecord(qt.legacy) ? qt.legacy : undefined;
  const id = asString(qt.rest_id) ?? asString(legacy?.id_str);
  if (!id) return undefined;

  const author = extractAuthor(qt);
  const noteResult = getNoteTweetResult(qt);
  const rawText =
    asString(noteResult?.text) ?? asString(legacy?.full_text) ?? "";
  const { media, mediaShortUrls } = extractMedia(legacy);
  const urlEntities = collectUrlEntities(qt, legacy);

  let cleanedText = rawText;
  for (const short of mediaShortUrls) {
    cleanedText = cleanedText.replaceAll(short, "");
  }
  for (const u of urlEntities) {
    cleanedText = cleanedText.replaceAll(u.url, u.expandedUrl);
  }
  cleanedText = decodeHtmlEntities(cleanedText).trim();

  return {
    id,
    url: `https://x.com/${author.handle}/status/${id}`,
    authorName: author.name,
    authorHandle: author.handle,
    authorAvatarUrl: author.avatarUrl,
    text: cleanedText,
    createdAt: parseTwitterDate(asString(legacy?.created_at)),
    mediaPreviewUrl: media[0]?.previewUrl,
  };
}

function extractTweet(
  rawResult: unknown,
  sortIndex: string
): CapturedBookmarkInput | null {
  const outer = unwrapTweetResult(rawResult);
  if (!outer) return null;

  const outerLegacy = isRecord(outer.legacy) ? outer.legacy : undefined;
  const bookmarkId = asString(outer.rest_id) ?? asString(outerLegacy?.id_str);
  if (!bookmarkId) return null;

  let repostedByHandle: string | undefined;
  let effective = outer;
  if (
    outerLegacy &&
    isRecord(outerLegacy.retweeted_status_result) &&
    outerLegacy.retweeted_status_result.result
  ) {
    const inner = unwrapTweetResult(outerLegacy.retweeted_status_result.result);
    if (inner) {
      repostedByHandle = extractAuthor(outer).handle;
      effective = inner;
    }
  }

  const legacy = isRecord(effective.legacy) ? effective.legacy : undefined;
  const author = extractAuthor(effective);
  const noteResult = getNoteTweetResult(effective);
  const noteText = asString(noteResult?.text);
  const rawText = noteText ?? asString(legacy?.full_text) ?? "";

  const { media, mediaShortUrls } = extractMedia(legacy);
  const urlEntities = collectUrlEntities(effective, legacy);
  const card = extractCardMetadata(effective);
  const article = extractArticle(effective);
  const quotedTweet = buildQuotedSnapshot(
    isRecord(effective.quoted_status_result)
      ? effective.quoted_status_result.result
      : undefined
  );

  // Clean text: strip trailing media t.co URLs and quoted-tweet self-links, expand external links
  let text = rawText;
  for (const shortUrl of mediaShortUrls) {
    text = text.replaceAll(shortUrl, "");
  }

  const links: ExtractedLink[] = [];
  const seenExpanded = new Set<string>();

  for (const entity of urlEntities) {
    const isQuotedSelfLink =
      quotedTweet &&
      entity.expandedUrl.includes(`/status/${quotedTweet.id}`);
    const isArticleSelfLink =
      article && /https?:\/\/(?:x|twitter)\.com\/i\/article\//i.test(entity.expandedUrl);

    if (isQuotedSelfLink || isArticleSelfLink) {
      text = text.replaceAll(entity.url, "");
      continue;
    }

    text = text.replaceAll(entity.url, entity.expandedUrl);

    if (!seenExpanded.has(entity.expandedUrl)) {
      seenExpanded.add(entity.expandedUrl);
      const domain = normalizeDomain(entity.expandedUrl);
      const matchesCard =
        card &&
        (card.url === entity.url ||
          card.url === entity.expandedUrl ||
          (card.domain && domain.endsWith(card.domain.toLowerCase())));

      links.push({
        url: entity.expandedUrl,
        displayUrl: entity.displayUrl,
        domain,
        title: matchesCard ? card.title : undefined,
        description: matchesCard ? card.description : undefined,
        thumbnailUrl: matchesCard ? card.thumbnailUrl : undefined,
      });
    }
  }

  // If the tweet has a link card whose URL wasn't in urlEntities
  if (card && card.title && links.length === 0 && card.url) {
    const domain = card.domain?.toLowerCase() || normalizeDomain(card.url);
    if (domain && domain !== "t.co") {
      links.push({
        url: card.url,
        displayUrl: domain,
        domain,
        title: card.title,
        description: card.description,
        thumbnailUrl: card.thumbnailUrl,
      });
    }
  }

  text = decodeHtmlEntities(text).replace(/[ \t]+\n/g, "\n").trim();

  const viewsObj = isRecord(effective.views) ? effective.views : undefined;
  const metrics: TweetMetrics = {
    likes: asNumber(legacy?.favorite_count) ?? 0,
    retweets: asNumber(legacy?.retweet_count) ?? 0,
    replies: asNumber(legacy?.reply_count) ?? 0,
    bookmarks: asNumber(legacy?.bookmark_count),
    views: asNumber(viewsObj?.count),
  };

  const hashtags = extractHashtags(effective, legacy);
  const contentKind = classifyContentKind({
    text,
    links,
    media,
    article,
    isLongNote: Boolean(noteText),
  });

  const effectiveId =
    asString(effective.rest_id) ?? asString(legacy?.id_str) ?? bookmarkId;

  return {
    id: bookmarkId,
    url: `https://x.com/${author.handle}/status/${effectiveId}`,
    authorName: author.name,
    authorHandle: author.handle,
    authorAvatarUrl: author.avatarUrl,
    authorVerified: author.verified,
    repostedByHandle,
    text,
    createdAt: parseTwitterDate(asString(legacy?.created_at)),
    sortIndex,
    media,
    links,
    quotedTweet,
    article,
    metrics,
    hashtags,
    isLongNote: Boolean(noteText),
    contentKind,
  };
}

function collectInstructionArrays(payload: unknown): UnknownRecord[][] {
  const results: UnknownRecord[][] = [];
  const visited = new Set<unknown>();

  function walk(node: unknown, depth: number): void {
    if (depth > 8 || !isRecord(node) || visited.has(node)) return;
    visited.add(node);

    if (Array.isArray(node.instructions)) {
      const valid = node.instructions.filter(isRecord);
      if (valid.length > 0) {
        results.push(valid);
        return;
      }
    }

    for (const value of Object.values(node)) {
      if (isRecord(value)) {
        walk(value, depth + 1);
      }
    }
  }

  walk(payload, 0);
  return results;
}

export interface ParseBookmarksResult {
  bookmarks: CapturedBookmarkInput[];
  hasBottomCursor: boolean;
}

export function parseBookmarksGraphQLResponse(
  payload: unknown
): ParseBookmarksResult {
  const instructionArrays = collectInstructionArrays(payload);
  const bookmarks: CapturedBookmarkInput[] = [];
  const seenIds = new Set<string>();
  let hasBottomCursor = false;

  const handleEntry = (entry: UnknownRecord) => {
    const sortIndex =
      asString(entry.sortIndex) ?? String(Date.now());
    const content = isRecord(entry.content) ? entry.content : undefined;
    if (!content) return;

    const entryType = asString(content.entryType);
    if (entryType === "TimelineTimelineCursor") {
      if (asString(content.cursorType) === "Bottom" && asString(content.value)) {
        hasBottomCursor = true;
      }
      return;
    }

    if (isRecord(content.itemContent)) {
      const tweetResults = isRecord(content.itemContent.tweet_results)
        ? content.itemContent.tweet_results
        : undefined;
      if (tweetResults?.result) {
        const extracted = extractTweet(tweetResults.result, sortIndex);
        if (extracted && !seenIds.has(extracted.id)) {
          seenIds.add(extracted.id);
          bookmarks.push(extracted);
        }
      }
      return;
    }

    if (Array.isArray(content.items)) {
      for (const moduleItem of content.items) {
        if (!isRecord(moduleItem)) continue;
        const innerItem = isRecord(moduleItem.item) ? moduleItem.item : undefined;
        const itemContent =
          innerItem && isRecord(innerItem.itemContent)
            ? innerItem.itemContent
            : undefined;
        const tweetResults =
          itemContent && isRecord(itemContent.tweet_results)
            ? itemContent.tweet_results
            : undefined;
        if (tweetResults?.result) {
          const extracted = extractTweet(tweetResults.result, sortIndex);
          if (extracted && !seenIds.has(extracted.id)) {
            seenIds.add(extracted.id);
            bookmarks.push(extracted);
          }
        }
      }
    }
  };

  for (const instructions of instructionArrays) {
    for (const instruction of instructions) {
      const type = asString(instruction.type);
      if (type === "TimelineAddEntries" && Array.isArray(instruction.entries)) {
        for (const entry of instruction.entries) {
          if (isRecord(entry)) handleEntry(entry);
        }
      } else if (
        type === "TimelineAddToModule" &&
        Array.isArray(instruction.moduleItems)
      ) {
        for (const moduleItem of instruction.moduleItems) {
          if (!isRecord(moduleItem)) continue;
          const innerItem = isRecord(moduleItem.item)
            ? moduleItem.item
            : undefined;
          const itemContent =
            innerItem && isRecord(innerItem.itemContent)
              ? innerItem.itemContent
              : undefined;
          const tweetResults =
            itemContent && isRecord(itemContent.tweet_results)
              ? itemContent.tweet_results
              : undefined;
          if (tweetResults?.result) {
            const extracted = extractTweet(
              tweetResults.result,
              String(Date.now())
            );
            if (extracted && !seenIds.has(extracted.id)) {
              seenIds.add(extracted.id);
              bookmarks.push(extracted);
            }
          }
        }
      }
    }
  }

  return { bookmarks, hasBottomCursor };
}

export function isBookmarkGraphQLUrl(url: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    const isXHost =
      host === "x.com" ||
      host.endsWith(".x.com") ||
      host === "twitter.com" ||
      host.endsWith(".twitter.com");
    if (!isXHost) return false;
    // Match /i/api/graphql/<queryId>/Bookmarks, BookmarkSearchTimeline, BookmarkFolderTimeline, etc.
    // Explicitly exclude DeleteBookmark / CreateBookmark / BookmarksAllDelete mutations.
    const path = parsed.pathname;
    if (!path.includes("/graphql/")) return false;
    const operation = path.split("/").pop() ?? "";
    return (
      /bookmark/i.test(operation) &&
      !/(?:create|delete|remove|add|clear|edit|slice|folders$)/i.test(operation)
    );
  } catch {
    return false;
  }
}
