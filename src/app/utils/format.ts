import type {
  ContentKind,
  ProjectColorKey,
  ProjectLane,
} from "../../types/models";

export const PROJECT_COLORS: Record<
  ProjectColorKey,
  {
    label: string;
    dot: string;
    badge: string;
    ring: string;
    border: string;
  }
> = {
  blue: {
    label: "Blue",
    dot: "bg-blue-500",
    badge:
      "bg-blue-500/12 text-blue-600 dark:text-blue-400 border-blue-500/25",
    ring: "ring-blue-500",
    border: "border-blue-500/40",
  },
  violet: {
    label: "Violet",
    dot: "bg-violet-500",
    badge:
      "bg-violet-500/12 text-violet-600 dark:text-violet-400 border-violet-500/25",
    ring: "ring-violet-500",
    border: "border-violet-500/40",
  },
  emerald: {
    label: "Emerald",
    dot: "bg-emerald-500",
    badge:
      "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border-emerald-500/25",
    ring: "ring-emerald-500",
    border: "border-emerald-500/40",
  },
  amber: {
    label: "Amber",
    dot: "bg-amber-500",
    badge:
      "bg-amber-500/12 text-amber-700 dark:text-amber-400 border-amber-500/25",
    ring: "ring-amber-500",
    border: "border-amber-500/40",
  },
  rose: {
    label: "Rose",
    dot: "bg-rose-500",
    badge:
      "bg-rose-500/12 text-rose-600 dark:text-rose-400 border-rose-500/25",
    ring: "ring-rose-500",
    border: "border-rose-500/40",
  },
  cyan: {
    label: "Cyan",
    dot: "bg-cyan-500",
    badge:
      "bg-cyan-500/12 text-cyan-700 dark:text-cyan-400 border-cyan-500/25",
    ring: "ring-cyan-500",
    border: "border-cyan-500/40",
  },
  orange: {
    label: "Orange",
    dot: "bg-orange-500",
    badge:
      "bg-orange-500/12 text-orange-700 dark:text-orange-400 border-orange-500/25",
    ring: "ring-orange-500",
    border: "border-orange-500/40",
  },
  zinc: {
    label: "Slate",
    dot: "bg-zinc-400",
    badge:
      "bg-zinc-500/12 text-zinc-700 dark:text-zinc-300 border-zinc-500/25",
    ring: "ring-zinc-400",
    border: "border-zinc-500/40",
  },
};

export const PROJECT_COLOR_KEYS = Object.keys(
  PROJECT_COLORS
) as ProjectColorKey[];

export const CONTENT_KIND_META: Record<
  ContentKind,
  { label: string; shortLabel: string; className: string }
> = {
  github: {
    label: "Code / Repo",
    shortLabel: "Code",
    className:
      "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
  },
  article: {
    label: "Article / Link",
    shortLabel: "Article",
    className:
      "bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/25",
  },
  thread: {
    label: "Thread",
    shortLabel: "Thread",
    className:
      "bg-violet-500/12 text-violet-700 dark:text-violet-300 border-violet-500/25",
  },
  note: {
    label: "Long Post",
    shortLabel: "Note",
    className:
      "bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-500/25",
  },
  video: {
    label: "Video / Demo",
    shortLabel: "Video",
    className:
      "bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25",
  },
  visual: {
    label: "Visual",
    shortLabel: "Visual",
    className:
      "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25",
  },
  post: {
    label: "Post",
    shortLabel: "Post",
    className:
      "bg-zinc-500/12 text-zinc-700 dark:text-zinc-300 border-zinc-500/25",
  },
};

export const PROJECT_LANES: Array<{
  key: ProjectLane;
  label: string;
  description: string;
}> = [
  { key: "to-try", label: "To Try", description: "Actionable ideas & tools to test" },
  { key: "inspiration", label: "Inspiration", description: "Visuals, UX, and creative sparks" },
  { key: "reference", label: "Reference", description: "Guides, specs, and docs to keep handy" },
  { key: "using", label: "Using", description: "Actively adopted in this project" },
];

export function formatRelativeTime(iso?: string): string {
  if (!iso) return "Never";
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return "";
  const diffSec = Math.round((Date.now() - ts) / 1000);
  if (diffSec < 45) return "Just now";
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.round(diffHr / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return new Date(ts).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: new Date(ts).getFullYear() !== new Date().getFullYear() ? "numeric" : undefined,
  });
}

export function formatFutureDate(iso?: string): string {
  if (!iso) return "";
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return "";
  const diffDays = Math.ceil((ts - Date.now()) / 86_400_000);
  if (diffDays <= 0) return "Due now";
  if (diffDays === 1) return "Tomorrow";
  if (diffDays < 7) return `In ${diffDays} days`;
  return new Date(ts).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

export function formatCompactNumber(num?: number): string {
  if (typeof num !== "number" || !Number.isFinite(num)) return "";
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1).replace(/\.0$/, "")}K`;
  return String(num);
}

export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  return target.isContentEditable;
}

export function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(9, 0, 0, 0);
  return d.toISOString();
}
