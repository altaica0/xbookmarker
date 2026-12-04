import { describe, expect, it } from "vitest";
import {
  isBookmarkGraphQLUrl,
  parseBookmarksGraphQLResponse,
} from "./xGraphql";

describe("isBookmarkGraphQLUrl", () => {
  it("matches X read-only bookmark GraphQL timelines", () => {
    expect(
      isBookmarkGraphQLUrl(
        "https://x.com/i/api/graphql/abc123/Bookmarks?variables=%7B%7D"
      )
    ).toBe(true);
    expect(
      isBookmarkGraphQLUrl(
        "https://api.x.com/graphql/xyz/BookmarkSearchTimeline"
      )
    ).toBe(true);
    expect(
      isBookmarkGraphQLUrl(
        "https://twitter.com/i/api/graphql/xyz/BookmarkFolderTimeline"
      )
    ).toBe(true);
  });

  it("ignores mutations and unrelated GraphQL operations", () => {
    expect(
      isBookmarkGraphQLUrl("https://x.com/i/api/graphql/abc/CreateBookmark")
    ).toBe(false);
    expect(
      isBookmarkGraphQLUrl("https://x.com/i/api/graphql/abc/DeleteBookmark")
    ).toBe(false);
    expect(
      isBookmarkGraphQLUrl("https://x.com/i/api/graphql/abc/BookmarksAllDelete")
    ).toBe(false);
    expect(
      isBookmarkGraphQLUrl("https://x.com/i/api/graphql/abc/HomeTimeline")
    ).toBe(false);
    expect(
      isBookmarkGraphQLUrl("https://example.com/i/api/graphql/abc/Bookmarks")
    ).toBe(false);
  });
});

describe("parseBookmarksGraphQLResponse", () => {
  it("parses modern X GraphQL entries with note_tweet, core user fields, cards, media, and quoted tweets", () => {
    const payload = {
      data: {
        bookmark_timeline_v2: {
          timeline: {
            instructions: [
              {
                type: "TimelineAddEntries",
                entries: [
                  {
                    entryId: "tweet-111",
                    sortIndex: "1999999999002",
                    content: {
                      entryType: "TimelineTimelineItem",
                      itemContent: {
                        itemType: "TimelineTweet",
                        tweet_results: {
                          result: {
                            __typename: "Tweet",
                            rest_id: "111",
                            core: {
                              user_results: {
                                result: {
                                  is_blue_verified: true,
                                  core: {
                                    name: "Alice Modern",
                                    screen_name: "alicemodern",
                                  },
                                  avatar: {
                                    image_url: "https://pbs.twimg.com/a.jpg",
                                  },
                                },
                              },
                            },
                            note_tweet: {
                              note_tweet_results: {
                                result: {
                                  text: "Full long-form breakdown of our repo &amp; benchmarks: https://t.co/repo123 https://t.co/pic123",
                                  entity_set: {
                                    urls: [
                                      {
                                        url: "https://t.co/repo123",
                                        expanded_url:
                                          "https://github.com/alice/fast-queue",
                                        display_url: "github.com/alice/fast-queue",
                                      },
                                    ],
                                    hashtags: [{ text: "rust" }],
                                  },
                                },
                              },
                            },
                            legacy: {
                              id_str: "111",
                              created_at: "Wed Nov 25 14:30:00 +0000 2026",
                              full_text: "Truncated...",
                              favorite_count: 500,
                              retweet_count: 42,
                              reply_count: 11,
                              extended_entities: {
                                media: [
                                  {
                                    type: "photo",
                                    url: "https://t.co/pic123",
                                    media_url_https:
                                      "https://pbs.twimg.com/media/chart.png",
                                    ext_alt_text: "Benchmark bar chart",
                                  },
                                ],
                              },
                            },
                            card: {
                              legacy: {
                                binding_values: [
                                  {
                                    key: "card_url",
                                    value: { string_value: "https://t.co/repo123" },
                                  },
                                  {
                                    key: "title",
                                    value: { string_value: "alice/fast-queue" },
                                  },
                                  {
                                    key: "description",
                                    value: {
                                      string_value: "Zero-alloc queue in Rust",
                                    },
                                  },
                                  {
                                    key: "domain",
                                    value: { string_value: "github.com" },
                                  },
                                ],
                              },
                            },
                            views: { count: "42000" },
                          },
                        },
                      },
                    },
                  },
                  {
                    entryId: "tweet-222",
                    sortIndex: "1999999999001",
                    content: {
                      entryType: "TimelineTimelineItem",
                      itemContent: {
                        tweet_results: {
                          result: {
                            __typename: "TweetWithVisibilityResults",
                            tweet: {
                              __typename: "Tweet",
                              rest_id: "222",
                              core: {
                                user_results: {
                                  result: {
                                    legacy: {
                                      name: "Bob Legacy",
                                      screen_name: "boblegacy",
                                      profile_image_url_https:
                                        "https://pbs.twimg.com/b.jpg",
                                    },
                                  },
                                },
                              },
                              legacy: {
                                id_str: "222",
                                created_at: "Tue Nov 24 09:00:00 +0000 2026",
                                full_text:
                                  "Great point about bookmark queues https://t.co/qt222",
                                entities: {
                                  urls: [
                                    {
                                      url: "https://t.co/qt222",
                                      expanded_url:
                                        "https://x.com/carol/status/999",
                                      display_url: "x.com/carol/status/999",
                                    },
                                  ],
                                },
                                favorite_count: 15,
                                retweet_count: 2,
                                reply_count: 1,
                              },
                              quoted_status_result: {
                                result: {
                                  __typename: "Tweet",
                                  rest_id: "999",
                                  core: {
                                    user_results: {
                                      result: {
                                        core: {
                                          name: "Carol",
                                          screen_name: "carol",
                                        },
                                      },
                                    },
                                  },
                                  legacy: {
                                    id_str: "999",
                                    full_text: "Quoted insight here.",
                                  },
                                },
                              },
                            },
                          },
                        },
                      },
                    },
                  },
                  {
                    entryId: "cursor-bottom",
                    sortIndex: "0",
                    content: {
                      entryType: "TimelineTimelineCursor",
                      cursorType: "Bottom",
                      value: "HBa000000",
                    },
                  },
                ],
              },
            ],
          },
        },
      },
    };

    const result = parseBookmarksGraphQLResponse(payload);
    expect(result.hasBottomCursor).toBe(true);
    expect(result.bookmarks).toHaveLength(2);

    const first = result.bookmarks[0];
    expect(first.id).toBe("111");
    expect(first.authorName).toBe("Alice Modern");
    expect(first.authorHandle).toBe("alicemodern");
    expect(first.contentKind).toBe("github");
    expect(first.text).toBe(
      "Full long-form breakdown of our repo & benchmarks: https://github.com/alice/fast-queue"
    );
    expect(first.links).toHaveLength(1);
    expect(first.links[0].title).toBe("alice/fast-queue");
    expect(first.media).toHaveLength(1);
    expect(first.media[0].altText).toBe("Benchmark bar chart");
    expect(first.metrics?.views).toBe(42000);
    expect(first.hashtags).toEqual(["rust"]);

    const second = result.bookmarks[1];
    expect(second.id).toBe("222");
    expect(second.authorName).toBe("Bob Legacy");
    expect(second.text).toBe("Great point about bookmark queues");
    expect(second.links).toHaveLength(0);
    expect(second.quotedTweet?.authorHandle).toBe("carol");
    expect(second.quotedTweet?.text).toBe("Quoted insight here.");
  });

  it("extracts native X Articles and skips unavailable tombstones", () => {
    const payload = {
      data: {
        future_bookmark_timeline_v3: {
          instructions: [
            {
              type: "TimelineAddEntries",
              entries: [
                {
                  entryId: "tweet-tombstone",
                  sortIndex: "200",
                  content: {
                    entryType: "TimelineTimelineItem",
                    itemContent: {
                      tweet_results: {
                        result: { __typename: "TweetTombstone" },
                      },
                    },
                  },
                },
                {
                  entryId: "tweet-333",
                  sortIndex: "199",
                  content: {
                    entryType: "TimelineTimelineItem",
                    itemContent: {
                      tweet_results: {
                        result: {
                          __typename: "Tweet",
                          rest_id: "333",
                          core: {
                            user_results: {
                              result: {
                                core: { name: "Writer", screen_name: "writer" },
                              },
                            },
                          },
                          legacy: {
                            id_str: "333",
                            full_text: "https://t.co/art333",
                            entities: {
                              urls: [
                                {
                                  url: "https://t.co/art333",
                                  expanded_url: "https://x.com/i/article/98765",
                                  display_url: "x.com/i/article/98765",
                                },
                              ],
                            },
                          },
                          article: {
                            article_results: {
                              result: {
                                title: "Deep Dive into Browser Storage",
                                preview_text: "An overview of IndexedDB...",
                              },
                            },
                          },
                        },
                      },
                    },
                  },
                },
              ],
            },
          ],
        },
      },
    };

    const result = parseBookmarksGraphQLResponse(payload);
    expect(result.bookmarks).toHaveLength(1);
    expect(result.bookmarks[0].contentKind).toBe("article");
    expect(result.bookmarks[0].article?.title).toBe(
      "Deep Dive into Browser Storage"
    );
    expect(result.bookmarks[0].text).toBe("");
  });

  it("ignores non-HTTP(S) URLs in card metadata and link entities", () => {
    const payload = {
      data: {
        bookmark_timeline_v2: {
          timeline: {
            instructions: [
              {
                type: "TimelineAddEntries",
                entries: [
                  {
                    entryId: "tweet-444",
                    sortIndex: "150",
                    content: {
                      entryType: "TimelineTimelineItem",
                      itemContent: {
                        tweet_results: {
                          result: {
                            __typename: "Tweet",
                            rest_id: "444",
                            core: {
                              user_results: {
                                result: {
                                  core: { name: "Tester", screen_name: "tester" },
                                },
                              },
                            },
                            legacy: {
                              id_str: "444",
                              full_text: "Suspicious card",
                              entities: {
                                urls: [
                                  {
                                    url: "https://t.co/bad",
                                    expanded_url: "javascript:alert(1)",
                                    display_url: "bad",
                                  },
                                ],
                              },
                            },
                            card: {
                              legacy: {
                                binding_values: [
                                  {
                                    key: "card_url",
                                    value: { string_value: "javascript:alert(2)" },
                                  },
                                  {
                                    key: "title",
                                    value: { string_value: "Click me" },
                                  },
                                ],
                              },
                            },
                          },
                        },
                      },
                    },
                  },
                ],
              },
            ],
          },
        },
      },
    };

    const result = parseBookmarksGraphQLResponse(payload);
    expect(result.bookmarks).toHaveLength(1);
    expect(result.bookmarks[0].links).toEqual([]);
  });
});
