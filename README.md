<img src="public/icons/icon.svg" width="64" height="64" alt="XBookmarker">

# XBookmarker

A **local-first Firefox extension** that turns your X bookmarks into a keyboard-driven queue and project workspace.

## Why?

- **Strict Queue vs. Kept separation:** Clear items out of your queue (`Done`, `References`, `Snooze`, `Discard`) or move them into dedicated **Projects** with personal notes and tags (`To Try`, `Inspiration`, `Reference`, `Using`).
- **Read-Only & Account-Safe on X:** Captures X's own bookmark GraphQL responses while you browse `x.com/i/bookmarks`. Never sends automated API requests, never auto-scrolls, and never runs bulk-unbookmark loops. When you want X's own bookmarks tab clean, save a JSON backup and use X's native **`··· → Clear all Bookmarks`** button once.
- **Local Storage & Markdown Export:** Everything stays locally in Firefox's IndexedDB with deterministic content classification (Code/Repo, Article, Thread, Long Post, Video, Visual) and one-click **Markdown export** per project.

---

## Install Locally in Firefox (Dev / Unpacked)

1. Install dependencies and build the extension:
   ```bash
   pnpm install
   pnpm build
   ```
2. Open **`about:debugging#/runtime/this-firefox`** in Firefox.
3. Click **"Load Temporary Add-on..."** and select `dist/manifest.json`.
4. Click the **XBookmarker** icon in your Firefox toolbar to open the full-tab workspace.
   - If Firefox MV3 prompts for `x.com` host permission, click **"Grant x.com Access"** inside XBookmarker (or enable it under `about:addons` → XBookmarker → Permissions).
5. Click **"Sync from X Bookmarks"** to open `x.com/i/bookmarks` and scroll down once — the floating corner pill passively captures your bookmarks live.

---

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `E` | Mark **Done** & clear from queue |
| `F` | **Attach to Project** (fuzzy picker + tag + inline project creation) |
| `R` | Save to **References** |
| `S` | **Snooze** (`1`–`4` for Tomorrow / 3 Days / Next Week / Next Month) |
| `X` | **Discard** |
| `A` / `D` | Previous / Next item (`←` / `→` also work) |
| `W` | Open original post on X |
| `C` | Focus inline note field |
| `Z` | **Undo** last action |
| `Q` | Global **Quick Search** (`Ctrl+K` and `/` also work) |
| `?` | Keyboard shortcuts cheat sheet |

---

## Development

```bash
pnpm test       # Run unit tests (X GraphQL parser, IndexedDB storage, Markdown export)
pnpm typecheck  # TypeScript check
pnpm build      # Build full Firefox MV3 extension into dist/
pnpm dev        # Run the triage UI standalone in Vite dev mode (supports sample data)
```
