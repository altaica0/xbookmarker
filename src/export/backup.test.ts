import { describe, expect, it } from "vitest";
import { validateBackupPayload } from "./backup";

describe("validateBackupPayload", () => {
  it("accepts a valid v1 backup and strips unsafe nested URL schemes", () => {
    const validated = validateBackupPayload({
      schemaVersion: 1,
      exportedAt: "2026-12-03T00:00:00.000Z",
      app: "xbookmarker",
      bookmarks: [
        {
          id: "123",
          url: "https://x.com/alice/status/123",
          authorName: "Alice",
          authorHandle: "alice",
          authorAvatarUrl: "javascript:alert(1)",
          text: "Hello",
          createdAt: "2026-12-01T00:00:00.000Z",
          sortIndex: "100",
          media: [
            {
              type: "photo",
              url: "https://pbs.twimg.com/media/ok.jpg",
              previewUrl: "https://pbs.twimg.com/media/ok.jpg",
            },
            {
              type: "photo",
              url: "javascript:evil()",
              previewUrl: "data:text/html,<script>alert(1)</script>",
            },
          ],
          links: [
            {
              url: "https://github.com/example/repo",
              displayUrl: "github.com/example/repo",
              domain: "github.com",
              thumbnailUrl: "javascript:void(0)",
            },
            {
              url: "javascript:alert(2)",
              displayUrl: "bad",
              domain: "",
            },
          ],
          quotedTweet: {
            id: "999",
            url: "javascript:alert(3)",
            authorName: "Bad",
            authorHandle: "bad",
            text: "Nope",
          },
          article: {
            title: "Safe Article",
            coverImageUrl: "data:image/svg+xml,<svg/>",
          },
          hashtags: ["dev"],
          contentKind: "github",
          capturedAt: "2026-12-01T00:00:00.000Z",
          status: "inbox",
          projectIds: ["p1"],
          note: "Check this out",
          tags: [],
          updatedAt: "2026-12-01T00:00:00.000Z",
        },
      ],
      projects: [
        {
          id: "p1",
          name: "Core",
          description: "",
          color: "blue",
          archived: false,
          createdAt: "2026-12-01T00:00:00.000Z",
          updatedAt: "2026-12-01T00:00:00.000Z",
        },
      ],
    });

    expect(validated.bookmarks).toHaveLength(1);
    const b = validated.bookmarks[0];
    expect(b.url).toBe("https://x.com/alice/status/123");
    expect(b.authorAvatarUrl).toBeUndefined();
    expect(b.media).toHaveLength(1);
    expect(b.media[0].url).toBe("https://pbs.twimg.com/media/ok.jpg");
    expect(b.links).toHaveLength(1);
    expect(b.links[0].url).toBe("https://github.com/example/repo");
    expect(b.links[0].thumbnailUrl).toBeUndefined();
    expect(b.quotedTweet).toBeUndefined();
    expect(b.article?.title).toBe("Safe Article");
    expect(b.article?.coverImageUrl).toBeUndefined();
  });

  it("rejects bookmarks with non-HTTP(S) primary URLs", () => {
    expect(() =>
      validateBackupPayload({
        schemaVersion: 1,
        exportedAt: "2026-12-03T00:00:00.000Z",
        app: "xbookmarker",
        bookmarks: [
          {
            id: "bad-1",
            url: "javascript:alert(1)",
            authorName: "Mallory",
            authorHandle: "mallory",
            text: "Malicious",
          },
        ],
        projects: [],
      })
    ).toThrow(/invalid URL/i);
  });

  it("migrates legacy 'discarded' status in backups to 'done'", () => {
    const validated = validateBackupPayload({
      schemaVersion: 1,
      exportedAt: "2026-12-03T00:00:00.000Z",
      app: "xbookmarker",
      bookmarks: [
        {
          id: "legacy-1",
          url: "https://x.com/alice/status/123",
          authorName: "Alice",
          authorHandle: "alice",
          text: "Legacy discarded item",
          status: "discarded",
        },
      ],
      projects: [],
    });

    expect(validated.bookmarks[0].status).toBe("done");
  });
});
