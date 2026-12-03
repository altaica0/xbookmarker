import type { Bookmark, Project, ProjectLane } from "../types/models";

const LANE_ORDER: Array<{ key: ProjectLane | "general"; label: string }> = [
  { key: "to-try", label: "To Try" },
  { key: "inspiration", label: "Inspiration" },
  { key: "reference", label: "Reference" },
  { key: "using", label: "Using" },
  { key: "general", label: "General" },
];

function formatDateShort(iso: string): string {
  try {
    return new Date(iso).toISOString().slice(0, 10);
  } catch {
    return "";
  }
}

function deriveTitle(bookmark: Bookmark): string {
  if (bookmark.article?.title) {
    return bookmark.article.title;
  }
  const firstTitledLink = bookmark.links.find((l) => l.title);
  if (firstTitledLink?.title) {
    return firstTitledLink.title;
  }
  const firstLine = bookmark.text
    .split("\n")
    .map((line) => line.trim())
    .find(Boolean);
  if (firstLine) {
    return firstLine.length > 78 ? `${firstLine.slice(0, 75)}...` : firstLine;
  }
  return `Post by @${bookmark.authorHandle}`;
}

function quoteLines(text: string): string {
  return text
    .split("\n")
    .map((line) => (line.trim().length > 0 ? `> ${line}` : ">"))
    .join("\n");
}

export function exportBookmarkToMarkdown(
  bookmark: Bookmark,
  projectNames: string[] = []
): string {
  const lines: string[] = [];
  const title = deriveTitle(bookmark);

  lines.push(`### ${title}`);
  lines.push("");

  const metaParts = [
    `@${bookmark.authorHandle}`,
    formatDateShort(bookmark.createdAt),
    `type: \`${bookmark.contentKind}\``,
    `[View on X](${bookmark.url})`,
  ];
  if (projectNames.length > 0) {
    metaParts.push(`projects: ${projectNames.join(", ")}`);
  }
  lines.push(`- ${metaParts.join(" · ")}`);

  if (bookmark.note.trim()) {
    lines.push("");
    lines.push(`> **My Note:** ${bookmark.note.trim().replace(/\n+/g, "\n> ")}`);
  }

  if (bookmark.text.trim()) {
    lines.push("");
    lines.push(bookmark.text.trim());
  }

  if (bookmark.article) {
    lines.push("");
    lines.push(`**Article:** ${bookmark.article.title}`);
    if (bookmark.article.bodyText || bookmark.article.previewText) {
      lines.push("");
      lines.push(
        quoteLines(
          (bookmark.article.bodyText ?? bookmark.article.previewText ?? "").trim()
        )
      );
    }
  }

  if (bookmark.quotedTweet) {
    lines.push("");
    lines.push(
      `**Quoted (@${bookmark.quotedTweet.authorHandle}):** [link](${bookmark.quotedTweet.url})`
    );
    if (bookmark.quotedTweet.text) {
      lines.push(quoteLines(bookmark.quotedTweet.text));
    }
  }

  if (bookmark.links.length > 0) {
    lines.push("");
    lines.push("**Links:**");
    for (const link of bookmark.links) {
      const label = link.title ? `${link.title} (${link.domain})` : link.url;
      lines.push(`- [${label}](${link.url})`);
    }
  }

  if (bookmark.tags.length > 0) {
    lines.push("");
    lines.push(`**Tags:** ${bookmark.tags.map((t) => `#${t}`).join(" ")}`);
  }

  return lines.join("\n");
}

export function exportProjectToMarkdown(
  project: Project,
  bookmarks: Bookmark[]
): string {
  const lines: string[] = [];
  lines.push(`# ${project.name}`);
  lines.push("");
  if (project.description.trim()) {
    lines.push(project.description.trim());
    lines.push("");
  }
  lines.push(
    `_Exported from XBookmarker on ${formatDateShort(new Date().toISOString())} · ${bookmarks.length} bookmark${bookmarks.length === 1 ? "" : "s"}_`
  );
  lines.push("");

  if (bookmarks.length === 0) {
    lines.push("_No bookmarks attached to this project yet._");
    return lines.join("\n");
  }

  const grouped = new Map<ProjectLane | "general", Bookmark[]>();
  for (const lane of LANE_ORDER) {
    grouped.set(lane.key, []);
  }
  for (const b of bookmarks) {
    const laneKey: ProjectLane | "general" = b.projectLane ?? "general";
    grouped.get(laneKey)?.push(b);
  }

  for (const lane of LANE_ORDER) {
    const items = grouped.get(lane.key) ?? [];
    if (items.length === 0) continue;
    lines.push("---");
    lines.push("");
    lines.push(`## ${lane.label} (${items.length})`);
    lines.push("");
    for (const item of items) {
      lines.push(exportBookmarkToMarkdown(item));
      lines.push("");
    }
  }

  return lines.join("\n").trim() + "\n";
}

export function slugifyFilename(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return slug || "xbookmarker-export";
}
