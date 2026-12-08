# Architecture note

## What I optimised for

The brief is open-ended, so I picked three things to make genuinely good rather than five things half-built:

1. **An editor that feels like a document editor.** Rich text, a real toolbar, debounced autosave with honest save states, and formatting that survives a refresh.
2. **Sharing that actually works across users.** Two seeded identities can hand a document to a third, permissions are enforced on the server, and the recipient sees it in their own dashboard.
3. **Persistence with no surprises.** Every save is a single sanitised write; nothing lives only in client state.

Everything else — real-time collaboration, comments, version history, folders, export — is deliberately out of scope. The requirement list rewards depth in the core flow, and each of those items would have eaten the timebox without strengthening the demo.

## Shape of the system

A single Next.js (App Router) application. There is no separate API service: server components load data directly through the repository, and route handlers exist for the mutations the client triggers.

```
Browser
  ├── server components (login, dashboard, editor shell)  ──► lib/repository.ts ──► libsql client
  └── client components (Tiptap, dialogs, menus, search)
        └── fetch /api/* route handlers ────────────────► lib/repository.ts ──► libsql client
```

Consequences of that choice:

- One deployment artefact, one set of types, no client/server DTO duplication.
- Server components can redirect/404 before rendering, so an unauthorised document never ships markup to the client.
- Client components still talk to HTTP endpoints, so the same permission checks apply no matter how a request is made.

### Data model

```
users            id, email (unique), name, password_hash, created_at
documents        id, owner_id → users, title, content (HTML), created_at, updated_at
document_shares  id, document_id → documents, user_id → users, role ('editor'|'viewer'), created_at
                 UNIQUE (document_id, user_id)
```

Three tables, because the product has exactly three concepts: a person, a document, and a grant. A document has one owner (`documents.owner_id`); access beyond that is a row in `document_shares`. A unique constraint makes "share twice" an update rather than a duplicate row, and a `CHECK` keeps the role closed.

Content is stored as **HTML**, not Tiptap JSON. HTML is what the import pipeline produces (Markdown and `.docx` both convert to HTML), what Tiptap accepts, and what a read-only viewer can render. It also means one sanitisation allowlist covers editor saves and imports. The cost is that HTML is less precise than a document model for future features like comments anchored to nodes; with version history or comments I would revisit this.

### Access control

The rule set is a pure function in `lib/access.ts`:

```
owner  → can view, edit, manage (share, revoke, delete)
editor → can view, edit
viewer → can view
none   → no access
```

`resolveAccess(ownerId, shares, userId)` is unit-tested directly, and the repository's `loadDocument()` calls it on **every** read and write:

- `getDocumentForUser()` returns `null` when there is no access, which the page turns into a 404 — so guessing a document id reveals nothing about whether it exists.
- `updateDocument()` throws `403` for viewers, `404` for non-participants.
- `shareDocument()`, `unshareDocument()` and `deleteDocument()` require `canManage`, so an editor cannot alter access or delete.

The UI mirrors these rules (read-only editor, hidden buttons) but never *is* the rule. That split is intentional: hiding UI is a courtesy, an HTTP check is the contract.

Sessions are stateless: a `base64url({sub, exp})` payload plus an HMAC-SHA256 signature in an HTTP-only cookie. Every request re-verifies the signature and expiry and re-reads the user row. The trade-off is that revoking a session requires the user's cookie to disappear — there is no session table. For a demo product that is acceptable; for a real one I would add a `sessions` table with a revoked flag.

### Autosave

The editor keeps a `pending` object of unsaved fields; typing schedules a flush 800 ms later. A flush sends one `PATCH` with whatever is pending, clears pending optimistically, and on failure merges the payload back and retries after 4 s. `Ctrl/Cmd+S` flushes immediately, and unsaved state triggers a `beforeunload` warning.

Two details worth calling out:

- **The save status is derived from real state**, not a timer. "Saved" only appears after a successful response, and partial failures keep the badge at "Unsaved changes".
- **Last-write-wins.** Two editors on the same document can overwrite each other. A concurrency token (`updated_at` precondition, or a version column) is the first thing I would add — see the README's next steps.

### Import pipeline

```
upload ──► size (5 MB) ──► extension allowlist ──► MIME allowlist ──► file signature
       ──► extract (mammoth | marked | paragraph mapping)
       ──► sanitizeDocumentHtml() ──► INSERT document ──► open in editor
```

Validation happens in layers because a filename is user-controlled: the extension is checked server-side, the browser-reported MIME type must be plausible, and the bytes must match (`.docx` must start with the zip `PK` signature; text files must not contain NUL bytes). All output passes through the same `sanitize-html` allowlist used for editor saves, so a file cannot introduce a script tag or an `onerror` attribute.

### Search

Search is a SQL `LIKE` over titles across both owned and shared documents, with `%` and `_` escaped so a query cannot act as a wildcard. The client commits the query to the URL after a 300 ms debounce and Next re-renders the server component — one source of truth for results, and one server round trip per pause rather than per keystroke. Title-only search is the honest scope: full-text search over document bodies would need FTS5 or an external index, which is more infrastructure than this exercise justifies.

## Trade-offs I made against the recommended plan

The plan suggested **PostgreSQL + Prisma**, **Tiptap JSON content**, **Zod**, and **shadcn/ui**. I kept the app framework/editor but chose differently elsewhere:

| Choice | Why | Cost |
| --- | --- | --- |
| **libSQL (local SQLite file, Turso in production)** instead of Postgres + Prisma | Zero setup for a reviewer (`npm install && npm run db:seed && npm run dev`), still the same SQL in production, no paid service, and the schema bootstraps itself. | No ORM or migration history; limited write concurrency; production needs a Turso account for persistence. |
| **HTML content** instead of Tiptap JSON | One representation for the editor, imports and read-only views, plus a single sanitisation choke point. | Less structural fidelity for future anchor/comment features. |
| **Hand-written validation** instead of Zod | The validation surface is small (login body, title/content patches, uploads) and the checks are explicit and colocated with the rules they protect. | Types are declared by hand; a schema library would catch some drift automatically. |
| **Hand-rolled Tailwind components** instead of shadcn/ui | No component-library setup, and full control over a small set of primitives (modal, buttons, menus) that fit the visual direction. | Less built-in accessibility polish than a mature library; focus trapping in the modal is deliberately minimal. |

Infrastructure-wise everything used is free: no paid dependency is required to run, build, test or review the app.

## Where the boundaries are

- **Server-side enforcement is the security boundary.** Every document endpoint resolves a user from the signed cookie and calls into the repository, which resolves access. No route trusts an id or role from the client.
- **Sanitisation is the content boundary.** Both write paths into `documents.content` go through `lib/content.ts`.
- **Uploads are validated in depth** (extension, MIME, signature, size), with specific error messages surfaced to the user.

## What I would tackle next

1. Pending-email invitations and optional link sharing with an explicit role (the current model only grants access to existing accounts).
2. Optimistic concurrency on saves, with a visible conflict state instead of last-write-wins.
3. Presence/awareness indicators (who else has the document open) before full real-time editing — cheap value, no CRDT.
4. Migration tooling and a Postgres adapter if this ever moved beyond a demo, keeping the repository as the only place SQL lives.
