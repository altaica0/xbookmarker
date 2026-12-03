import type {
  ArticleSnapshot,
  ContentKind,
  ExtractedLink,
  MediaItem,
} from "../types/models";

const CODE_DOMAINS = new Set([
  "github.com",
  "gitlab.com",
  "npmjs.com",
  "crates.io",
  "pypi.org",
  "huggingface.co",
  "codepen.io",
  "codesandbox.io",
  "gist.github.com",
]);

const VIDEO_DOMAINS = new Set([
  "youtube.com",
  "youtu.be",
  "vimeo.com",
  "loom.com",
  "twitch.tv",
]);

const SOCIAL_NON_ARTICLE_DOMAINS = new Set([
  "x.com",
  "twitter.com",
  "t.co",
  "pic.twitter.com",
  "pic.x.com",
  "instagram.com",
  "tiktok.com",
]);

export function normalizeDomain(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
}

export function classifyContentKind(input: {
  text: string;
  links: ExtractedLink[];
  media: MediaItem[];
  article?: ArticleSnapshot;
  isLongNote?: boolean;
}): ContentKind {
  const { text, links, media, article, isLongNote } = input;

  if (links.some((link) => CODE_DOMAINS.has(link.domain))) {
    return "github";
  }

  if (article) {
    return "article";
  }

  const hasVideoMedia = media.some(
    (m) => m.type === "video" || m.type === "animated_gif"
  );
  const hasVideoLink = links.some((link) => VIDEO_DOMAINS.has(link.domain));
  if (hasVideoMedia || hasVideoLink) {
    return "video";
  }

  const hasExternalArticleLink = links.some(
    (link) => link.domain && !SOCIAL_NON_ARTICLE_DOMAINS.has(link.domain)
  );
  if (hasExternalArticleLink) {
    return "article";
  }

  const trimmed = text.trim();
  const threadSignal =
    /(?:^|\s)(?:1\/\d*|🧵|a\s+thread\b|thread:|\bthread\s*👇|\bmega\s*thread\b)/i.test(
      trimmed
    );
  if (threadSignal) {
    return "thread";
  }

  if (isLongNote || trimmed.length >= 420) {
    return "note";
  }

  if (media.some((m) => m.type === "photo")) {
    return "visual";
  }

  return "post";
}
