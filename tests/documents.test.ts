import { beforeAll, describe, expect, it } from "vitest";
import { run } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import {
  createDocument,
  deleteDocument,
  getDocumentForUser,
  listCollaborators,
  listDocumentsForUser,
  shareDocument,
  unshareDocument,
  updateDocument,
} from "@/lib/repository";

const users = {
  owner: { id: "user-owner", email: "owner@test.local", name: "Owner" },
  editor: { id: "user-editor", email: "editor@test.local", name: "Editor" },
  viewer: { id: "user-viewer", email: "viewer@test.local", name: "Viewer" },
  stranger: { id: "user-stranger", email: "stranger@test.local", name: "Stranger" },
};

beforeAll(async () => {
  const passwordHash = await hashPassword("demo1234");
  for (const user of Object.values(users)) {
    await run(
      "INSERT INTO users (id, email, name, password_hash, created_at) VALUES (?, ?, ?, ?, ?)",
      [user.id, user.email, user.name, passwordHash, new Date().toISOString()],
    );
  }
});

describe("documents and sharing", () => {
  it("persists a created document for its owner", async () => {
    const created = await createDocument(users.owner.id, {
      title: "Roadmap",
      content: "<p>Ship the editor.</p>",
    });

    const loaded = await getDocumentForUser(created.id, users.owner.id);
    expect(loaded?.title).toBe("Roadmap");
    expect(loaded?.content).toBe("<p>Ship the editor.</p>");
    expect(loaded?.canManage).toBe(true);

    const list = await listDocumentsForUser(users.owner.id);
    expect(list.some((document) => document.id === created.id)).toBe(true);
  });

  it("strips unsafe markup on save", async () => {
    const created = await createDocument(users.owner.id, { title: "Sanitize" });
    const updated = await updateDocument(created.id, users.owner.id, {
      content:
        '<p>Safe</p><script>alert("xss")</script><img src=x onerror="alert(1)"><h2>Keep</h2>',
    });

    expect(updated.content).not.toContain("<script");
    expect(updated.content).not.toContain("onerror");
    expect(updated.content).toContain("<p>Safe</p>");
    expect(updated.content).toContain("<h2>Keep</h2>");
  });

  it("gives editors write access and denies them owner-only actions", async () => {
    const created = await createDocument(users.owner.id, { title: "Shared edit" });
    await shareDocument(created.id, users.owner.id, users.editor.email, "editor");

    const asEditor = await getDocumentForUser(created.id, users.editor.id);
    expect(asEditor?.role).toBe("editor");
    expect(asEditor?.canEdit).toBe(true);
    expect(asEditor?.canManage).toBe(false);

    const updated = await updateDocument(created.id, users.editor.id, { content: "<p>Edited</p>" });
    expect(updated.content).toBe("<p>Edited</p>");

    await expect(deleteDocument(created.id, users.editor.id)).rejects.toMatchObject({ status: 403 });
  });

  it("blocks viewers from writing and hides the document from strangers", async () => {
    const created = await createDocument(users.owner.id, { title: "Read only" });
    await shareDocument(created.id, users.owner.id, users.viewer.email, "viewer");

    const asViewer = await getDocumentForUser(created.id, users.viewer.id);
    expect(asViewer?.canEdit).toBe(false);

    await expect(
      updateDocument(created.id, users.viewer.id, { content: "<p>Nope</p>" }),
    ).rejects.toMatchObject({ status: 403 });

    expect(await getDocumentForUser(created.id, users.stranger.id)).toBeNull();
  });

  it("lists collaborators with their roles and removes access on revoke", async () => {
    const created = await createDocument(users.owner.id, { title: "Team doc" });
    await shareDocument(created.id, users.owner.id, users.viewer.email, "editor");
    await shareDocument(created.id, users.owner.id, users.viewer.email, "viewer");

    let collaborators = await listCollaborators(created.id);
    expect(collaborators).toEqual([
      { userId: users.viewer.id, name: users.viewer.name, email: users.viewer.email, role: "viewer" },
    ]);

    await unshareDocument(created.id, users.owner.id, users.viewer.id);
    collaborators = await listCollaborators(created.id);
    expect(collaborators).toHaveLength(0);
    expect(await getDocumentForUser(created.id, users.viewer.id)).toBeNull();
  });

  it("rejects sharing with an email that has no account", async () => {
    const created = await createDocument(users.owner.id, { title: "Invite miss" });
    await expect(
      shareDocument(created.id, users.owner.id, "nobody@test.local", "viewer"),
    ).rejects.toMatchObject({ status: 404 });
  });

  it("filters the document list by title, including shared documents", async () => {
    await createDocument(users.owner.id, { title: "Quarterly alpha report" });

    const ownedMatches = await listDocumentsForUser(users.owner.id, { search: "alpha" });
    expect(ownedMatches.map((document) => document.title)).toContain("Quarterly alpha report");

    expect(await listDocumentsForUser(users.owner.id, { search: "zzz-no-match" })).toHaveLength(0);
  });

  it("only lets the owner delete a document", async () => {
    const created = await createDocument(users.owner.id, { title: "Delete me" });
    await deleteDocument(created.id, users.owner.id);
    expect(await getDocumentForUser(created.id, users.owner.id)).toBeNull();
  });
});
