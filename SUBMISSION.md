# Submission — Ajaia Docs

A lightweight collaborative document editor: create, format, import and share documents.

## Links

| Item | Location |
| --- | --- |
| Google Drive folder (all materials) | `TODO — add Drive folder link` |
| Live product URL | `TODO — add deployed URL` |
| Walkthrough video (3–5 min) | see `WALKTHROUGH_URL.txt` |

> The two `TODO` links above must be filled in before submitting. Everything else in this file is accurate for the build in this folder.

## Review credentials

Password for all accounts: **`demo1234`** (also shown on the login screen).

| Name | Email | What they demonstrate |
| --- | --- | --- |
| Moosa Ishfaq | `moosa@example.com` | Owns two documents; editor on the "Q1 launch checklist" shared by Ahmed |
| Ahmed Khan | `ahmed@example.com` | Owns "Q1 launch checklist"; editor on Moosa's welcome document |
| Sarah Ali | `sarah@example.com` | **View-only** access to shared documents |

Sign in with one click from the account cards, and switch accounts later from the profile menu (top right) without returning to the login screen.

## How to run locally

```bash
npm install
npm run db:seed     # demo users + sample documents
npm run dev         # http://localhost:3000
```

Requires Node.js 20+. No API keys, accounts or paid services are needed; the database is a local SQLite file created on first run. The production build and test suite:

```bash
npm run build
npm test            # 18 tests
```

## What is included

| Path | Contents |
| --- | --- |
| `app/` | Screens (`/`, `/login`, `/docs`, `/docs/[id]`) and route handlers under `app/api/` |
| `components/` | Editor, toolbar, share dialog, dashboard rows and live search, profile menu, primitives |
| `lib/` | Access rules, repository, auth/password, content sanitisation and import, database client and schema |
| `scripts/seed.ts` | Idempotent demo seed |
| `tests/` | 18 Vitest tests (access matrix, documents/permissions, import validation) |
| `README.md` | Setup, accounts, supported file types, configuration, limitations |
| `ARCHITECTURE.md` | Data model, access model, autosave/import/search design, trade-offs |
| `AI_WORKFLOW.md` | AI tools used, where they helped, what I changed or rejected, how I verified |
| `SUBMISSION.md` | This file |
| `WALKTHROUGH_URL.txt` | Video URL |

Not included: screenshots/GIF (local setup needs no extra steps beyond three commands) and a seed script in the deployed environment (documented in the README as a one-time step).

## 5-minute review script

1. Open the live URL → sign in as **Moosa**.
2. **New document** → type a title and some text → apply bold, a heading and a bulleted list → watch **Saved** in the header → refresh → content and formatting are still there.
3. **Import file** on the dashboard → upload a `.md` file → it opens as an editable document with headings and lists.
4. **Share** on Moosa's welcome document → quick-add **Ahmed** as *Can edit* → open the profile menu → switch to **Ahmed** → the document appears under **Shared with me** with a "Can edit" badge → edit it → switch back to Moosa and open it: the edit is there.
5. Switch to **Sarah** → the same document shows a **View only** badge, a view-only banner and no toolbar; any client-side attempt to save returns `403`.
6. Back as Moosa, **Share** → set Sarah's access to *Can edit* or remove her → her dashboard reflects it immediately.

## Feature status

**Working end to end**
- Demo sign-in, account switching, signed session cookies
- Dashboard with Home / My documents / Shared with me, counts, debounced live title search, row actions (rename, copy link, delete)
- Document creation, rename (dashboard and editor), delete with confirmation, reopen
- Rich text: bold, italic, underline, H1–H3, body text, bulleted/numbered lists, undo/redo
- Autosave (debounced ~800 ms) with Saving/Saved/Unsaved/failed states, retry, Ctrl/Cmd+S, unsaved-changes warning, word count, last-edited time
- Import `.txt`, `.md`, `.docx` (5 MB max) into a new document, validated by extension, MIME type and file signature
- Per-user sharing with editor/viewer roles, role changes, revocation, owner-only management, server-side enforcement (403 for viewers, 404 for non-participants)
- HTML sanitisation on both write paths (editor saves and imports)
- 18 automated tests; typecheck and production build passing

**Partial / intentionally limited**
- **Sharing is limited to the three seeded accounts.** There is no invite for an email without an account and no link-based access; "Copy link" copies a URL, not a permission.
- **Autosave is last-write-wins.** Two editors in the same document can overwrite each other; no conflict detection.
- **Sessions** are stateless signed cookies (7 days) with no server-side revocation.
- **Search** covers document titles only, as a case-insensitive substring match.
- **Production persistence** needs a Turso database and a one-time seed; the local SQLite file is not suitable for serverless hosting.

**Not built (deliberate scope cuts)**
- Real-time collaboration, live cursors/presence
- Comments and suggestion mode
- Version history
- PDF/Markdown export
- Grid/list toggle
- Folders, notifications, offline editing
- Self-serve sign-up, password reset, login rate limiting

## What I would build next (2–4 hours)

1. **Pending-email invitations + optional link sharing** so access is not limited to seeded accounts (highest value for a real product).
2. **Optimistic concurrency on autosave** (`updated_at` precondition with a visible conflict notice) instead of silently overwriting.
3. **Presence indicators** (who has the document open) as a cheap first step towards collaboration.
4. **Hardening**: rate limiting and CSRF tokens on auth and mutations, plus a required production `SESSION_SECRET`.

## Verification performed

Automated and scripted checks that were actually run:

- `npm test` — 18/18 passing
- `npx tsc --noEmit` — clean
- `npm run build` — clean production build (before the final debounced-search change)
- HTTP walkthrough against the production server: sign-in, create/rename/edit, share as editor and viewer, viewer write → `403`, read-only page render, Markdown import → `201`, binary `.txt` and invalid `.docx` → `400`, dashboard views and search

Not verified automatically: browser interaction and visual polish (editor feel, modal overlay positioning, the 300 ms search debounce, mobile layout). These are the first things to check in a manual pass.
