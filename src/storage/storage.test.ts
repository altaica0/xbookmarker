import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { IndexedDbStorageAdapter } from "./idb";
import type { CapturedBookmarkInput } from "../types/models";

function makeInput(id: string, overrides: Partial<CapturedBookmarkInput> = {}): CapturedBookmarkInput {
  return {
    id,
    url: `https://x.com/user/status/${id}`,
    authorName: "Test User",
    authorHandle: "testuser",
    text: `Tweet content ${id}`,
    createdAt: "2026-11-25T10:00:00.000Z",
    sortIndex: `1000${id}`,
    media: [],
    links: [],
    hashtags: [],
    contentKind: "post",
    ...overrides,
  };
}

describe("IndexedDbStorageAdapter", () => {
  it("deduplicates re-synced bookmarks without overwriting user triage state, notes, or projects", async () => {
    const adapter = new IndexedDbStorageAdapter(`test_db_${Date.now()}_1`);
    const project = await adapter.createProject({
      name: "My App",
      description: "Core build",
      color: "blue",
    });

    const first = await adapter.upsertCapturedBookmarks([
      makeInput("101"),
      makeInput("102"),
    ]);
    expect(first.added).toBe(2);
    expect(first.totalInbox).toBe(2);

    await adapter.updateBookmark("101", {
      status: "done",
      projectIds: [project.id],
      projectLane: "to-try",
      note: "Important shader technique",
      tags: ["graphics"],
    });

    // Re-sync same bookmarks plus one new one
    const second = await adapter.upsertCapturedBookmarks([
      makeInput("101", { text: "Updated longer tweet content 101" }),
      makeInput("102"),
      makeInput("103"),
    ]);
    expect(second.added).toBe(1);
    expect(second.updated).toBe(2);
    expect(second.totalInbox).toBe(2); // 102 and 103 in inbox; 101 remains done

    const all = await adapter.getAllBookmarks();
    const b101 = all.find((b) => b.id === "101");
    expect(b101?.status).toBe("done");
    expect(b101?.note).toBe("Important shader technique");
    expect(b101?.projectIds).toEqual([project.id]);
    expect(b101?.projectLane).toBe("to-try");
    expect(b101?.text).toBe("Updated longer tweet content 101");
  });

  it("wakes expired snoozed bookmarks and cleans project references on project delete", async () => {
    const adapter = new IndexedDbStorageAdapter(`test_db_${Date.now()}_2`);
    const project = await adapter.createProject({
      name: "Temp Project",
      description: "",
      color: "emerald",
    });

    await adapter.upsertCapturedBookmarks([makeInput("201"), makeInput("202")]);
    await adapter.updateBookmark("201", {
      status: "snoozed",
      snoozedUntil: "2026-12-01T00:00:00.000Z",
      projectIds: [project.id],
    });
    await adapter.updateBookmark("202", {
      status: "snoozed",
      snoozedUntil: "2026-12-10T00:00:00.000Z",
    });

    const woken = await adapter.wakeExpiredSnoozed("2026-12-02T12:00:00.000Z");
    expect(woken).toBe(1);

    await adapter.deleteProject(project.id);
    const all = await adapter.getAllBookmarks();
    const b201 = all.find((b) => b.id === "201");
    const b202 = all.find((b) => b.id === "202");

    expect(b201?.status).toBe("inbox");
    expect(b201?.snoozedUntil).toBeUndefined();
    expect(b201?.projectIds).toEqual([]);
    expect(b202?.status).toBe("snoozed");
  });

  it("exports and re-imports backup cleanly", async () => {
    const adapterA = new IndexedDbStorageAdapter(`test_db_${Date.now()}_3a`);
    const adapterB = new IndexedDbStorageAdapter(`test_db_${Date.now()}_3b`);
    const p = await adapterA.createProject({
      name: "Exported Project",
      description: "Desc",
      color: "violet",
    });
    await adapterA.upsertCapturedBookmarks([makeInput("301")]);
    await adapterA.updateBookmark("301", {
      projectIds: [p.id],
      note: "Keep this",
    });

    const backup = await adapterA.exportBackup();
    const res = await adapterB.importBackup(backup, "replace");
    expect(res.bookmarksImported).toBe(1);
    expect(res.projectsImported).toBe(1);

    const snapshot = await adapterB.getSnapshot();
    expect(snapshot.bookmarks[0].note).toBe("Keep this");
    expect(snapshot.projects[0].name).toBe("Exported Project");
  });

  it("normalizes legacy 'discarded' bookmarks stored in IndexedDB to 'done'", async () => {
    const dbName = `test_db_${Date.now()}_4`;
    const adapter = new IndexedDbStorageAdapter(dbName);
    await adapter.upsertCapturedBookmarks([makeInput("401")]);

    // Write a legacy status: "discarded" directly into IndexedDB (bypassing adapter)
    await new Promise<void>((resolve, reject) => {
      const openReq = indexedDB.open(dbName, 1);
      openReq.onerror = () => reject(openReq.error);
      openReq.onsuccess = () => {
        const db = openReq.result;
        const tx = db.transaction("bookmarks", "readwrite");
        const store = tx.objectStore("bookmarks");
        const getReq = store.get("401");
        getReq.onsuccess = () => {
          store.put({ ...getReq.result, status: "discarded" });
        };
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => reject(tx.error);
      };
    });

    const snapshot = await adapter.getSnapshot();
    expect(snapshot.bookmarks[0].status).toBe("done");
  });
});
