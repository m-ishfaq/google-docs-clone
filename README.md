# Ajaia Docs

A lightweight collaborative document editor: create a document, write and format it, import a file into a new document, and share documents with other users as an editor or a viewer.

Built for the Ajaia LLC full-stack product engineering exercise.

---

## Quick start

Requirements: **Node.js 20+** (built and tested on Node 22) and npm.

```bash
npm install
npm run db:seed     # creates local.db, demo users and sample documents
npm run dev         # http://localhost:3000
```

No external service, account or API key is required to run locally. The database is a local SQLite file (`local.db`) created on first use.

### Demo accounts

All three accounts use the password **`demo1234`**.

| Name | Email | Access |
| --- | --- | --- |
| Moosa Ishfaq | `moosa@example.com` | Owns two documents, editor on one shared with him |
| Ahmed Khan | `ahmed@example.com` | Owns "Q1 launch checklist", editor on Moosa's welcome doc |
| Sarah Ali | `sarah@example.com` | View-only access to shared documents |

Sign-in is one click from the login page — the account cards fill in the credentials. You can also switch accounts from the profile menu in the top-right without going back to the login screen, which is the quickest way to demonstrate sharing.

### Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm run db:seed` | Idempotent seed of demo users and sample documents |
| `npm test` | Vitest suite (access rules, permissions, imports, search) |
| `npm run test:watch` | Vitest in watch mode |

The schema bootstraps itself with `CREATE TABLE IF NOT EXISTS` on the first query, so a brand-new database needs no migration step. `npm run db:seed` can be run repeatedly.

---

## What you can do

**Documents**
- Create a blank document, or import a file into a new document
- Rename from the editor header or from the dashboard row menu
- Edit with bold, italic, underline, H1–H3, body text, bulleted and numbered lists, undo/redo
- Autosave (debounced ~800 ms) with a **Saving… / Saved / Unsaved changes** indicator, retry on failure, `Ctrl/Cmd+S` to save immediately, and a warning if you close the tab with unsaved changes
- Delete a document (owner only) with confirmation
- Reopen at any time; formatting and structure are preserved

**Dashboard**
- Sidebar views: Home (recent), My documents, Shared with me, with counts
- Live search by title, debounced at 300 ms — results update as you type
- Owned vs shared documents are visually distinct, with role badges ("Can edit" / "View only"), owner names, collaborator counts and last-modified times
- Row actions: rename, copy link, delete

**Sharing**
- Owner can invite another account by email as **Editor** or **Viewer**, change the role later, or revoke access
- Sharing dialog lists the owner and everyone with access
- Permissions are enforced on the server, not just hidden in the UI: a viewer's `PATCH` gets `403`, a document is invisible (`404`) to anyone without access, and revoked documents disappear from the recipient's list
- Only the owner can share, revoke or delete

**File import** — supported types are stated in the upload button and enforced server-side:

| Extension | Behaviour |
| --- | --- |
| `.txt` | Blank-line separated paragraphs, single newlines become line breaks, HTML escaped |
| `.md` | Parsed as Markdown into rich text (headings, lists, emphasis, links, code) |
| `.docx` | Converted to rich text with `mammoth`, headings and lists preserved |

Limits: **5 MB maximum**. Files are validated by extension, browser-reported MIME type and file signature (a `.docx` must be a zip archive; a `.txt`/`.md` must not contain binary NUL bytes). Errors are shown in the UI. Imports create a new document and open it in the editor — there is no attachment system, by design.

---

## Configuration

Everything works with defaults locally. These variables are read when set:

| Variable | Default | Notes |
| --- | --- | --- |
| `DATABASE_URL` | `file:local.db` | Any libSQL/SQLite URL. Use a Turso `libsql://…` URL in production |
| `DATABASE_AUTH_TOKEN` | _(unset)_ | Required for a remote Turso database |
| `SESSION_SECRET` | dev fallback string | HMAC key for session cookies. **Set a long random value in production** |

Locally you can put these in `.env.local`; Next.js loads it automatically. Nothing in `.env*` is committed.

---

## Tests

```bash
npm test
```

18 tests across three files:

- `tests/access.test.ts` — the permission matrix (owner / editor / viewer / stranger)
- `tests/documents.test.ts` — document persistence, HTML sanitisation, editor updates, viewer write denial, 404 for non-participants, collaborator listing, role updates, revocation, owner-only delete, title search
- `tests/content.test.ts` — Markdown/plain-text conversion, HTML escaping, MIME and file-signature rejection, filename-to-title handling

---

## Deployment

The app is a standard Next.js build. The only production-specific concern is storage: a local SQLite file does not survive on serverless platforms.

1. Create a free [Turso](https://turso.tech) database (`turso db create ajaia-docs`) and get its URL and token.
2. Set `DATABASE_URL`, `DATABASE_AUTH_TOKEN` and `SESSION_SECRET` in the hosting environment (for Vercel: Project → Settings → Environment Variables).
3. Deploy (`npx vercel --prod` or connect the repository).
4. Seed the production database once, from your machine:

   ```bash
   DATABASE_URL="libsql://…" DATABASE_AUTH_TOKEN="…" npm run db:seed
   ```

   Without this step there are no accounts to sign in with.

The schema is created automatically on the first request, so no migration command is needed.

---

## Scope and known limitations

Deliberately **not** built, to keep depth in the core flow: real-time collaboration/live cursors, comments, version history, PDF/Markdown export, folders, notifications, offline editing, grid/list toggle, and a self-serve sign-up flow.

Known limitations worth stating plainly:

- **Sharing only works between the three seeded accounts.** There is no invite-by-email for an address without an account, and no link-based access. "Copy link" shares a URL, not permission.
- **Single-user editing semantics.** Autosave is last-write-wins; two people editing the same document at once would overwrite each other's paragraphs. No conflict resolution.
- **Sessions cannot be revoked individually** — they are signed, stateless cookies that expire after 7 days.
- No rate limiting on login, and the dev fallback `SESSION_SECRET` is not safe for production.
- Search matches titles only, as a case-insensitive substring.
- SQLite/libSQL rather than Postgres: simple and free to run, but not built for high write concurrency.

### What I would do with another 2–4 hours

1. Pending-email invites: store an invitation for an address without an account and materialise access when that account exists, so sharing is not limited to seeded users.
2. Optimistic-concurrency guard on autosave (store `updated_at` and reject stale writes with a visible conflict notice) instead of last-write-wins.
3. Real-time presence/awareness indicators, and optional link sharing with a token and an explicit role.
4. A deeper editor: links, highlight, text alignment, checklists and Markdown export.
5. Rate limiting and CSRF tokens on the auth and mutating endpoints for a hardened deployment.

---

## Project layout

```
app/
  api/                     route handlers (auth, documents, shares, import, users)
  docs/                    dashboard and editor screens
  login/                   demo sign-in
components/                editor, toolbar, sharing dialog, dashboard rows/search, profile menu
lib/
  access.ts                pure permission resolver (unit-tested)
  repository.ts            all document/share queries + server-side permission enforcement
  auth.ts / password.ts    signed cookie sessions, scrypt hashing
  content.ts               HTML sanitisation and txt/md/docx import
  db.ts / schema.ts        libSQL client and schema bootstrap
scripts/seed.ts            demo accounts and sample documents
tests/                     Vitest suite
```

See `ARCHITECTURE.md` for design decisions, `AI_WORKFLOW.md` for how AI tools were used, and `SUBMISSION.md` for the deliverable checklist.
