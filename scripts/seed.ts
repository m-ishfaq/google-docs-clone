/**
 * Idempotent seed: demo accounts + a small set of documents that demonstrate
 * owned vs. shared documents on first login.
 *
 * Run with: npm run db:seed
 */
import { randomUUID } from "node:crypto";
import { run } from "../lib/db";
import { hashPassword } from "../lib/password";
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "../lib/demo";
import { findUserRowByEmail } from "../lib/users";
import { createDocument, listDocumentsForUser, shareDocument } from "../lib/repository";

const WELCOME_CONTENT = `
<h1>Welcome to Ajaia Docs</h1>
<p>This is a lightweight collaborative editor. A few things worth trying:</p>
<ul>
  <li><strong>Format text</strong> with the toolbar — bold, italic, underline, headings and lists.</li>
  <li><strong>Autosave</strong> runs as you type; the header shows the save state.</li>
  <li><strong>Share</strong> the document with Ahmed or Sarah using the Share button.</li>
  <li><strong>Import</strong> a <code>.txt</code>, <code>.md</code> or <code>.docx</code> file from the dashboard.</li>
</ul>
<p>Ahmed has editor access to this document; Sarah has view-only access.</p>
`.trim();

const MEETING_NOTES = `
<h2>Weekly sync — product</h2>
<p><strong>Attendees:</strong> Moosa, Ahmed, Sarah</p>
<h3>Decisions</h3>
<ol>
  <li>Ship the editor scope first; real-time presence is out of scope.</li>
  <li>Sharing model is per-user, not per-link.</li>
</ol>
<h3>Follow ups</h3>
<ul>
  <li>Moosa: draft the architecture note.</li>
  <li>Ahmed: review the import flow.</li>
  <li>Sarah: proofread the share dialog copy.</li>
</ul>
`.trim();

async function main() {
  for (const user of DEMO_ACCOUNTS) {
    const existing = await findUserRowByEmail(user.email);
    if (existing) {
      console.log(`· user already exists: ${user.email}`);
      continue;
    }
    await run(
      "INSERT INTO users (id, email, name, password_hash, created_at) VALUES (?, ?, ?, ?, ?)",
      [
        randomUUID(),
        user.email,
        user.name,
        await hashPassword(DEMO_PASSWORD),
        new Date().toISOString(),
      ],
    );
    console.log(`+ created user ${user.email}`);
  }

  const moosa = await findUserRowByEmail("moosa@example.com");
  const ahmed = await findUserRowByEmail("ahmed@example.com");
  const sarah = await findUserRowByEmail("sarah@example.com");
  if (!moosa || !ahmed || !sarah) throw new Error("Demo users were not created.");

  const moosaDocs = await listDocumentsForUser(moosa.id);
  if (moosaDocs.length > 0) {
    console.log("· documents already seeded, skipping sample documents");
    return;
  }

  const welcome = await createDocument(moosa.id, {
    title: "Welcome to Ajaia Docs",
    content: WELCOME_CONTENT,
  });
  await createDocument(moosa.id, {
    title: "Meeting notes — weekly sync",
    content: MEETING_NOTES,
  });

  const checklist = await createDocument(ahmed.id, {
    title: "Q1 launch checklist",
    content:
      "<h2>Q1 launch checklist</h2><ul><li>Draft release notes</li><li>Confirm rollout order</li><li>Brief support team</li></ul>",
  });

  await shareDocument(welcome.id, moosa.id, "ahmed@example.com", "editor");
  await shareDocument(welcome.id, moosa.id, "sarah@example.com", "viewer");
  await shareDocument(checklist.id, ahmed.id, "moosa@example.com", "editor");
  await shareDocument(checklist.id, ahmed.id, "sarah@example.com", "viewer");

  console.log("+ seeded 3 documents and sharing relationships");
  console.log(`\nDemo accounts (password: ${DEMO_PASSWORD})`);
  for (const user of DEMO_ACCOUNTS) console.log(`  ${user.email} — ${user.name}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
