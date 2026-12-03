<img src="public/icons/icon.svg" width="64" height="64" alt="XBookmarker">

# XBookmarker

A **local-first browser extension** (Firefox & Chrome) that turns your X bookmarks into a keyboard-driven queue and project workspace.

## Why?

- **Strict Queue vs. Kept separation:** Clear items out of your queue (`Done`, `References`, `Snooze`, `Discard`) or move them into dedicated **Projects** with personal notes and tags (`To Try`, `Inspiration`, `Reference`, `Using`).
- **Read-Only & Account-Safe on X:** Captures X's own bookmark GraphQL responses while you browse `x.com/i/bookmarks`. Never sends automated API requests, never auto-scrolls, and never runs bulk-unbookmark loops. When you want X's own bookmarks tab clean, save a JSON backup and use X's native **`··· → Clear all Bookmarks`** button once.
- **Local Storage & Markdown Export:** Everything stays locally in your browser's IndexedDB with deterministic content classification (Code/Repo, Article, Thread, Long Post, Video, Visual) and one-click **Markdown export** per project.

---

## Install Locally (Dev / Unpacked)

First, install dependencies and build both browser targets:

```bash
pnpm install
pnpm build
```

### Firefox
1. Open **`about:debugging#/runtime/this-firefox`** in Firefox.
2. Click **"Load Temporary Add-on..."** and select `dist/firefox/manifest.json`.
3. Click the **XBookmarker** icon in your toolbar to open the workspace.
   - If Firefox MV3 prompts for `x.com` host permission, click **"Grant x.com Access"** inside XBookmarker (or enable it under `about:addons` → XBookmarker → Permissions).
4. Click **"Sync from X Bookmarks"** to open `x.com/i/bookmarks` and scroll down once — the floating corner pill captures your bookmarks live.

### Chrome (and Chromium browsers)
1. Open **`chrome://extensions`** and enable **Developer mode**.
2. Click **"Load unpacked"** and select the `dist/chrome` folder.
3. Click the **XBookmarker** icon in your toolbar, then click **"Sync from X Bookmarks"** and scroll through `x.com/i/bookmarks`.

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

## Development & Release Packaging

Requires Node 20+ and `pnpm` (`pnpm@10`).

```bash
pnpm test           # Run unit tests (X GraphQL parser, IndexedDB storage, Markdown export)
pnpm typecheck      # TypeScript check
pnpm build          # Build both dist/firefox/ and dist/chrome/
pnpm build:firefox  # Build Firefox target only (dist/firefox/)
pnpm build:chrome   # Build Chrome target only (dist/chrome/)
pnpm release        # Build and create store-ready zips in releases/
pnpm dev            # Run the UI standalone in Vite dev mode
```

Running `pnpm release` outputs three zip files in `releases/`:
- `xbookmarker-<version>-firefox.zip` — upload to Mozilla Add-ons (AMO)
- `xbookmarker-<version>-source.zip` — clean source archive for AMO reviewer verification (`pnpm install --frozen-lockfile && pnpm build`, output in `dist/firefox/`)
- `xbookmarker-<version>-chrome.zip` — upload to the Chrome Web Store

## License

[MIT](LICENSE)
