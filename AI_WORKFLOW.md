# AI workflow note

I used AI heavily for *typing* and sparingly for *deciding*. The product decisions, the scope cuts and the permission model were mine; the AI wrote most of the first draft of the code, and I spent the time I saved on reviewing behaviour, tightening validation and testing.

## Tools

- **An AI coding agent (Freebuff / Buffy) inside the repo** for scaffolding, route handlers, components, styling, tests and draft documentation.
- **In-editor AI chat** for short, local questions: route handler signatures in Next 15, Tiptap v3 extension options, libSQL query API.
- **No AI in the deployed runtime.** Nothing about the app's behaviour calls a model at request time.

## Where it materially sped up the work

| Task | What AI produced | Why that was a win |
| --- | --- | --- |
| Project scaffold | `package.json`, tsconfig, Next/Tailwind/Vitest config, folder structure | 20 minutes of boilerplate with nothing to learn |
| Data layer | Schema DDL, libSQL client wrapper, repository queries | Mechanical CRUD; I reviewed the SQL and the permission checks |
| UI shell | Dashboard, editor chrome, modals, empty states, Tailwind tokens | Volume work; I directed layout and tone |
| Test scaffolding | Vitest config and the permission-test cases | Let me spend time on the *cases that matter* rather than setup |
| Documentation | First drafts of the README/architecture notes | Structure first, then I edited for accuracy |

The biggest real gain was not "code speed" but **breadth**: I could try a dashboard view structure, a share dialog and an upload validator in one pass, then keep what held up.

## What I changed or rejected

Concrete corrections I made to AI output during the build:

1. **Rejected Postgres + Prisma from the recommended plan.** It would have forced reviewers to create a database before seeing anything. I kept a libSQL/SQLite data layer so `npm install && npm run db:seed && npm run dev` is the whole setup, and documented Turso for production persistence.
2. **Restructured the auth module.** The first AI draft kept hashing, user queries and `next/headers` access in one file, which made it unimportable from scripts and tests. I split it into `password.ts` (pure hashing), `users.ts` (queries) and `auth.ts` (request-bound sessions). That single change is why the seed script and Vitest can run outside a request.
3. **Fixed a shadowing bug in a client component.** An AI-written component took a prop named `document`, shadowing the global `document` and breaking `addEventListener`. Caught by `tsc`, renamed the prop to `doc`.
4. **Fixed a search race.** The first debounced-search implementation let a slow response overwrite characters typed after the request went out. I added a `committed` ref so only *external* URL changes resync the input.
5. **Replaced a form-submit search with a debounced one.** The AI first shipped a plain `GET` form; that is not live search. I specified a 300 ms debounce, shallow `router.replace`, Enter-to-search-now, Escape-to-clear, and a pending indicator.
6. **Simplified redundant access logic.** A draft computed `canEdit` twice in the row mapper, once through `resolveAccess` with placeholder arguments. I removed the second derivation and kept the role from SQL.
7. **Tightened upload validation.** The AI's first version only checked the extension. I required MIME plausibility *and* the zip (`PK`) signature for `.docx`, and a NUL-byte check for text files, so a renamed binary is rejected with a specific message.
8. **Removed unnecessary dependencies.** The installed `@tiptap/extension-underline` was already bundled in StarterKit v3, and a `sign-out-button` component became dead code once the profile menu handled sign-out. Both deleted.
9. **Rejected an unverified deployment.** The AI was ready to deploy to Vercel with the local SQLite file, which silently loses data on serverless. I stopped it and documented the Turso requirement instead.

## How I verified correctness

- **Unit tests on the access rules** (`tests/access.test.ts`): owner, editor, viewer, stranger — the matrix in one pure function.
- **Integration tests against a real database** (`tests/documents.test.ts`): persistence across a create/read, sanitisation of a script-tag payload, editors can write but not delete, viewers get a `403` on write, non-participants get `null`, roles can be changed and revoked, unknown emails rejected, owner-only delete, title search.
- **Import tests** (`tests/content.test.ts`): Markdown → rich text, plain text → paragraphs with escaping, unsupported extensions, fake `.docx` and binary `.txt` rejection.
- **Typecheck and production build** (`tsc --noEmit`, `next build`).
- **An HTTP walkthrough** against the production server with real cookies: sign in as Moosa, create and patch a document, share it with Sarah as a viewer, then confirm Sarah's `PATCH` returns `403 "You have view-only access to this document."`, that her editor page renders read-only, and that a Markdown import returns `201`.

I deliberately keep the limits of that verification visible: the checks above are tests, typecheck, build and HTTP. **I did not claim browser visual QA of the editor or the debounce interval** — those need a human pass, and the submission notes which checks are automated versus manual.

## What I would not hand to AI

Scope cuts (no real-time collaboration, no comments, no version history), the permission model, the "HTML vs Tiptap JSON" storage decision, and the decision of what is *not* worth building in the timebox. Those are the judgement calls the exercise is actually testing, and they need to be defensible in a walkthrough — so they stay with me.
