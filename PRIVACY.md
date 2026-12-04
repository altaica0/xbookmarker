# Privacy Policy — XBookmarker

**Effective Date:** December 3, 2026

XBookmarker is a local-first browser extension for organizing your X bookmarks into a queue and project workspace. Your data stays in your browser and is never sent to us or any third-party analytics, tracking, or backend service.

## 1. Data XBookmarker Handles

When you visit `x.com` or `twitter.com` (specifically while scrolling your X Bookmarks pages), XBookmarker passively observes X's read-only Bookmark GraphQL responses already loaded by your browser and saves the resulting bookmark items locally inside your browser's **IndexedDB** storage, including:

- Bookmark text, links, hashtags, timestamps, engagement counts, quoted post snapshots, article text/titles, and media metadata/URLs returned by X.
- Author display names, handles, verification flags, and avatar URLs.
- Data you create inside XBookmarker: queue statuses (`Done`, `References`, `Snoozed`, `Discarded`), project names/descriptions/tags, personal notes, and display settings.

## 2. How Data Is Stored and Used

- **100% Local Storage:** All synced bookmarks, projects, notes, and settings are stored strictly locally in your browser's IndexedDB database for the sole purpose of powering the XBookmarker workspace, search, and export features.
- **No Developer Servers or Analytics:** XBookmarker does **not** run any remote server, does **not** transmit your bookmarks or browsing activity off your device, and contains **no** telemetry, ads, or third-party trackers.
- **No Account Mutations:** XBookmarker never modifies, creates, or deletes bookmarks or other content on your X account, and never reads or exfiltrates your X authentication cookies or credentials.
- **Direct Media Display:** When viewing saved bookmarks in the XBookmarker tab, images (such as author avatars, attached photos, and link thumbnails) are loaded directly by your browser from X's media CDN (`pbs.twimg.com`) with `referrerPolicy="no-referrer"`.

## 3. Permissions Used

- **`https://x.com/*` and `https://twitter.com/*` host permissions:** Required so XBookmarker can passively read Bookmark GraphQL responses and display the sync status indicator as you navigate X's single-page app to `/i/bookmarks`.
- **`scripting` permission:** Used solely to attach XBookmarker's passive listener and sync indicator to already-open `x.com` / `twitter.com` tabs upon installation or permission grant without requiring a manual page reload.

## 4. Data Export and Deletion

You remain in complete control of your data at all times:

- **Export:** Export all data as JSON (via **Settings → Export Backup (.json)**) or export individual projects as Markdown.
- **Delete:** Clear data or uninstall the XBookmarker extension from your browser to permanently remove its local IndexedDB storage.

## 5. Third-Party Affiliation

XBookmarker is an independent open-source extension and is not affiliated with, endorsed by, or sponsored by X Corp.

## 6. Contact

For questions or privacy concerns, please open an issue on the [XBookmarker GitHub repository](https://github.com/altaica0/xbookmarker/issues).
