import { describe, expect, it } from "vitest";
import { exportProjectToMarkdown, slugifyFilename } from "./markdown";
import type { Bookmark, Project } from "../types/models";

describe("exportProjectToMarkdown", () => {
  it("groups bookmarks by lane and formats notes, links, and quoted tweets cleanly", () => {
    const project: Project = {
      id: "proj_1",
      name: "Shader Lab",
      description: "WebGPU rendering notes.",
      color: "emerald",
      archived: false,
      createdAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-01T00:00:00.000Z",
    };

    const bookmarks: Bookmark[] = [
      {
        id: "1",
        url: "https://x.com/alice/status/1",
        authorName: "Alice",
        authorHandle: "alice",
        text: "Check out this blue noise WGSL repo.",
        createdAt: "2026-11-30T12:00:00.000Z",
        capturedAt: "2026-12-01T12:00:00.000Z",
        sortIndex: "100",
        media: [],
        links: [
          {
            url: "https://github.com/alice/wgsl-noise",
            displayUrl: "github.com/alice/wgsl-noise",
            domain: "github.com",
            title: "wgsl-noise",
          },
        ],
        hashtags: [],
        contentKind: "github",
        status: "done",
        projectIds: ["proj_1"],
        projectLane: "to-try",
        note: "Use for background dithering.",
        tags: ["webgpu"],
        updatedAt: "2026-12-01T12:00:00.000Z",
      },
    ];

    const md = exportProjectToMarkdown(project, bookmarks);
    expect(md).toContain("# Shader Lab");
    expect(md).toContain("## To Try (1)");
    expect(md).toContain("### wgsl-noise");
    expect(md).toContain("> **My Note:** Use for background dithering.");
    expect(md).toContain("[wgsl-noise (github.com)](https://github.com/alice/wgsl-noise)");
    expect(md).toContain("#webgpu");
  });

  it("slugifies project filenames safely", () => {
    expect(slugifyFilename("Local-First Notes App!")).toBe(
      "local-first-notes-app"
    );
  });
});
