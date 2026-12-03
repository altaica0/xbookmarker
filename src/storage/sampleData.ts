import type { CapturedBookmarkInput, ProjectColorKey } from "../types/models";
import type { StorageAdapter } from "./adapter";

const SAMPLE_PROJECTS: Array<{
  name: string;
  description: string;
  color: ProjectColorKey;
}> = [
  {
    name: "Local-First Notes App",
    description:
      "CRDT sync patterns, IndexedDB performance, and minimal keyboard UI ideas.",
    color: "blue",
  },
  {
    name: "Design System Refresh",
    description:
      "Typography scales, micro-interactions, and clean dark-mode palettes.",
    color: "violet",
  },
  {
    name: "Weekend Shader Experiments",
    description: "WebGPU shaders, procedural noise, and post-processing guides.",
    color: "emerald",
  },
];

const now = Date.now();
const hour = 3_600_000;

export const SAMPLE_BOOKMARKS: CapturedBookmarkInput[] = [
  {
    id: "sample_1990010101",
    url: "https://x.com/localfirstdev/status/1990010101",
    authorName: "Maya Lin",
    authorHandle: "localfirstdev",
    authorVerified: true,
    text: "Spent two weeks benchmarking IndexedDB batching vs. OPFS SQLite for browser extensions.\n\nTL;DR: single-transaction bulk puts in IndexedDB handle 10,000+ bookmark records in <18ms with zero WASM bundle overhead. Full repo and benchmark harness here:\n\nhttps://github.com/example/idb-extension-bench",
    createdAt: new Date(now - 6 * hour).toISOString(),
    sortIndex: "9000000000000000108",
    media: [],
    links: [
      {
        url: "https://github.com/example/idb-extension-bench",
        displayUrl: "github.com/example/idb-extension-bench",
        domain: "github.com",
        title: "idb-extension-bench — IndexedDB vs OPFS benchmarks for WebExtensions",
        description:
          "Reproducible browser extension storage benchmarks across Firefox and Chromium.",
      },
    ],
    metrics: { likes: 1420, retweets: 214, replies: 48, views: 89400 },
    hashtags: ["localfirst", "webdev"],
    contentKind: "github",
    isSample: true,
  },
  {
    id: "sample_1990010102",
    url: "https://x.com/raunofreiberg_demo/status/1990010102",
    authorName: "Soren Patel",
    authorHandle: "soren_ui",
    authorVerified: false,
    text: "1/ A tiny detail that makes keyboard-driven triage tools feel twice as fast:\n\nNever put a confirmation modal on reversible actions. Act immediately, advance the card, and give the user a 6-second Undo toast bound to Z.\n\nHere's our full breakdown of zero-latency triage loops:",
    createdAt: new Date(now - 14 * hour).toISOString(),
    sortIndex: "9000000000000000107",
    media: [],
    links: [],
    quotedTweet: {
      id: "sample_q_1",
      url: "https://x.com/interfacecraft_demo/status/1989999900",
      authorName: "Interface Craft",
      authorHandle: "interfacecraft",
      text: "The difference between a tool you open every day and one you abandon is whether processing 10 items feels lighter than ignoring them.",
      createdAt: new Date(now - 20 * hour).toISOString(),
    },
    metrics: { likes: 3290, retweets: 412, replies: 93, views: 215000 },
    hashtags: ["ux", "design"],
    contentKind: "thread",
    isSample: true,
  },
  {
    id: "sample_1990010103",
    url: "https://x.com/graphicslab_demo/status/1990010103",
    authorName: "Elena Kowalski",
    authorHandle: "elena_shaders",
    authorVerified: true,
    text: "Wrote a practical guide to domain warping and blue-noise dithering in WebGPU so gradients never band on dark OLED panels.\n\nIncludes copy-paste WGSL snippets and interactive diagrams: https://shaderfield.example.dev/blue-noise-dithering",
    createdAt: new Date(now - 28 * hour).toISOString(),
    sortIndex: "9000000000000000106",
    media: [],
    links: [
      {
        url: "https://shaderfield.example.dev/blue-noise-dithering",
        displayUrl: "shaderfield.example.dev/blue-noise-dithering",
        domain: "shaderfield.example.dev",
        title: "Eliminating Dark-Mode Gradient Banding with Blue Noise in WGSL",
        description:
          "A concise visual walkthrough of triangular PDF dithering in WebGPU fragment shaders.",
      },
    ],
    metrics: { likes: 980, retweets: 164, replies: 27, views: 54200 },
    hashtags: ["webgpu", "shaders"],
    contentKind: "article",
    isSample: true,
  },
  {
    id: "sample_1990010104",
    url: "https://x.com/sysdesign_demo/status/1990010104",
    authorName: "Marcus Vance",
    authorHandle: "mvance_eng",
    authorVerified: false,
    text: "Read this once and you'll never debug Firefox MV3 permissions the hard way again:\n\n1. Host permissions in MV3 can be toggled off by users at any time — always check browser.permissions.contains() and offer a clean re-grant button.\n2. Bundle background and content scripts as self-contained files so Firefox never trips over chunk paths.\n3. Use Shadow DOM for any injected UI on third-party pages so host CSS can't corrupt your layout.",
    createdAt: new Date(now - 40 * hour).toISOString(),
    sortIndex: "9000000000000000105",
    media: [],
    links: [],
    isLongNote: true,
    metrics: { likes: 612, retweets: 88, replies: 19, views: 31800 },
    hashtags: ["firefox", "extensions"],
    contentKind: "note",
    isSample: true,
  },
  {
    id: "sample_1990010105",
    url: "https://x.com/devtools_demo/status/1990010105",
    authorName: "Devon Brooks",
    authorHandle: "devon_builds",
    authorVerified: true,
    text: "Open-sourced a tiny zero-dependency fuzzy matcher (~1.2 KB) that weights word-boundary matches and acronym hits just like VS Code's Quick Open.\n\nGreat for command palettes and project pickers: https://github.com/example/micro-fuzzy",
    createdAt: new Date(now - 52 * hour).toISOString(),
    sortIndex: "9000000000000000104",
    media: [],
    links: [
      {
        url: "https://github.com/example/micro-fuzzy",
        displayUrl: "github.com/example/micro-fuzzy",
        domain: "github.com",
        title: "micro-fuzzy — 1.2KB fuzzy scoring for command palettes",
        description: "Deterministic acronym & prefix scoring in TypeScript.",
      },
    ],
    metrics: { likes: 2150, retweets: 310, replies: 41, views: 112000 },
    hashtags: ["typescript", "opensource"],
    contentKind: "github",
    isSample: true,
  },
  {
    id: "sample_1990010106",
    url: "https://x.com/readinghabit_demo/status/1990010106",
    authorName: "Nadia Okafor",
    authorHandle: "nadia_writes",
    authorVerified: false,
    text: "Published a short X Article on why 'Read Later' lists become guilt piles — and why separating 'consumed once' from 'project reference' fixes it.",
    createdAt: new Date(now - 72 * hour).toISOString(),
    sortIndex: "9000000000000000103",
    media: [],
    links: [],
    article: {
      title: "Escaping the Read-Later Graveyard",
      previewText:
        "Most bookmark managers optimize for saving faster. Almost none optimize for finishing what you saved and turning useful posts into concrete output.",
      bodyText:
        "Most bookmark managers optimize for saving faster. Almost none optimize for finishing what you saved and turning useful posts into concrete output.\n\nThe secret is treating bookmarks like an inbox with four outcomes: finish & forget, route to an active project with one sentence of context, keep in a small references list, or ruthlessly discard.",
    },
    metrics: { likes: 1840, retweets: 295, replies: 64, views: 98500 },
    hashtags: ["productivity", "pkm"],
    contentKind: "article",
    isSample: true,
  },
];

export async function seedSampleWorkspace(
  adapter: StorageAdapter
): Promise<{ projectsCreated: number; bookmarksAdded: number }> {
  const existingProjects = await adapter.getAllProjects();
  const createdProjects = [];
  for (const spec of SAMPLE_PROJECTS) {
    const exists = existingProjects.find(
      (p) => p.name === spec.name && p.isSample
    );
    if (exists) {
      createdProjects.push(exists);
    } else {
      const p = await adapter.createProject({ ...spec, isSample: true });
      createdProjects.push(p);
    }
  }

  const upsertRes = await adapter.upsertCapturedBookmarks(SAMPLE_BOOKMARKS);

  // Pre-assign one sample item to a project so the user immediately sees a populated Project Space too
  if (createdProjects[2]) {
    await adapter.updateBookmark("sample_1990010103", {
      status: "done",
      projectIds: [createdProjects[2].id],
      projectLane: "to-try",
      note: "Try the triangular blue-noise dither pass on our dark canvas background gradient.",
      triagedAt: new Date().toISOString(),
    });
  }

  return {
    projectsCreated: createdProjects.length,
    bookmarksAdded: upsertRes.added,
  };
}
