import { randomUUID } from "node:crypto";
import { query, run } from "./db";
import { resolveAccess, type Access, type AccessRole, type ShareRole } from "./access";
import { findUserRowByEmail } from "./users";
import { sanitizeDocumentHtml } from "./content";
import { AppError } from "./errors";

export type DocumentSummary = {
  id: string;
  title: string;
  ownerId: string;
  ownerName: string;
  ownerEmail: string;
  role: AccessRole;
  canEdit: boolean;
  canManage: boolean;
  collaboratorCount: number;
  createdAt: string;
  updatedAt: string;
};

export type DocumentDetail = DocumentSummary & { content: string };

export type Collaborator = {
  userId: string;
  name: string;
  email: string;
  role: ShareRole | "owner";
};

type DocumentRow = {
  id: string;
  title: string;
  content: string;
  owner_id: string;
  owner_name: string;
  owner_email: string;
  role: AccessRole;
  collaborator_count: number;
  created_at: string;
  updated_at: string;
};

const SUMMARY_COLUMNS = `
  d.id, d.title, d.owner_id, d.created_at, d.updated_at,
  u.name AS owner_name, u.email AS owner_email,
  (SELECT COUNT(*) FROM document_shares s2 WHERE s2.document_id = d.id) AS collaborator_count
`;

function toSummary(row: DocumentRow): DocumentSummary {
  // The SQL already tells us the viewer's role for this document.
  const canEdit = row.role === "owner" || row.role === "editor";
  const canManage = row.role === "owner";

  return {
    id: row.id,
    title: row.title,
    ownerId: row.owner_id,
    ownerName: row.owner_name,
    ownerEmail: row.owner_email,
    role: row.role,
    canEdit,
    canManage,
    collaboratorCount: Number(row.collaborator_count ?? 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listDocumentsForUser(
  userId: string,
  options: { search?: string } = {},
): Promise<DocumentSummary[]> {
  const search = options.search?.trim();
  const pattern = search ? `%${search.replace(/[\\%_]/g, (match) => `\\${match}`)}%` : null;
  const filter = pattern ? " AND lower(d.title) LIKE ? ESCAPE '\\'" : "";
  const args: unknown[] = [userId];
  if (pattern) args.push(pattern.toLowerCase());
  args.push(userId);
  if (pattern) args.push(pattern.toLowerCase());

  const rows = await query<DocumentRow>(
    `SELECT ${SUMMARY_COLUMNS}, 'owner' AS role
       FROM documents d
       JOIN users u ON u.id = d.owner_id
      WHERE d.owner_id = ?${filter}
     UNION ALL
     SELECT ${SUMMARY_COLUMNS}, s.role AS role
       FROM documents d
       JOIN users u ON u.id = d.owner_id
       JOIN document_shares s ON s.document_id = d.id
      WHERE s.user_id = ?${filter}
      ORDER BY updated_at DESC`,
    args,
  );

  return rows.map(toSummary);
}

type DocAccess = { row: DocumentRow; access: Access };

async function loadDocument(documentId: string, userId: string): Promise<DocAccess | null> {
  const rows = await query<DocumentRow>(
    `SELECT ${SUMMARY_COLUMNS}, d.content, '' AS role
       FROM documents d
       JOIN users u ON u.id = d.owner_id
      WHERE d.id = ?
      LIMIT 1`,
    [documentId],
  );

  const row = rows[0];
  if (!row) return null;

  const shareRows = await query<{ user_id: string; role: ShareRole }>(
    "SELECT user_id, role FROM document_shares WHERE document_id = ?",
    [documentId],
  );

  const access = resolveAccess(
    row.owner_id,
    shareRows.map((share) => ({ userId: share.user_id, role: share.role })),
    userId,
  );

  return access ? { row, access } : null;
}

export async function getDocumentForUser(
  documentId: string,
  userId: string,
): Promise<DocumentDetail | null> {
  const result = await loadDocument(documentId, userId);
  if (!result) return null;

  const { row, access } = result;
  const summary = toSummary({ ...row, role: access.role });

  return {
    ...summary,
    canEdit: access.canEdit,
    canManage: access.canManage,
    content: row.content,
  };
}

export async function createDocument(
  ownerId: string,
  input: { title?: string; content?: string } = {},
): Promise<DocumentDetail> {
  const id = randomUUID();
  const now = new Date().toISOString();
  const title = (input.title || "Untitled document").trim().slice(0, 200) || "Untitled document";
  const content = sanitizeDocumentHtml(input.content ?? "");

  await run(
    `INSERT INTO documents (id, owner_id, title, content, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [id, ownerId, title, content, now, now],
  );

  const created = await getDocumentForUser(id, ownerId);
  if (!created) throw new AppError(500, "Document could not be created.");
  return created;
}

export async function updateDocument(
  documentId: string,
  userId: string,
  patch: { title?: string; content?: string },
): Promise<DocumentDetail> {
  const loaded = await loadDocument(documentId, userId);
  if (!loaded) throw new AppError(404, "Document not found, or you do not have access to it.");
  if (!loaded.access.canEdit) {
    throw new AppError(403, "You have view-only access to this document.");
  }

  const updates: string[] = [];
  const args: unknown[] = [];

  if (typeof patch.title === "string") {
    const title = patch.title.trim().slice(0, 200);
    updates.push("title = ?");
    args.push(title || "Untitled document");
  }

  if (typeof patch.content === "string") {
    updates.push("content = ?");
    args.push(sanitizeDocumentHtml(patch.content));
  }

  if (updates.length === 0) throw new AppError(400, "Nothing to update.");

  updates.push("updated_at = ?");
  args.push(new Date().toISOString(), documentId);

  await run(`UPDATE documents SET ${updates.join(", ")} WHERE id = ?`, args);

  const updated = await getDocumentForUser(documentId, userId);
  if (!updated) throw new AppError(404, "Document not found.");
  return updated;
}

export async function deleteDocument(documentId: string, userId: string): Promise<void> {
  const loaded = await loadDocument(documentId, userId);
  if (!loaded) throw new AppError(404, "Document not found, or you do not have access to it.");
  if (!loaded.access.canManage) throw new AppError(403, "Only the owner can delete this document.");

  await run("DELETE FROM document_shares WHERE document_id = ?", [documentId]);
  await run("DELETE FROM documents WHERE id = ?", [documentId]);
}

export async function listCollaborators(documentId: string): Promise<Collaborator[]> {
  const rows = await query<{
    user_id: string;
    name: string;
    email: string;
    role: ShareRole;
  }>(
    `SELECT s.user_id, u.name, u.email, s.role
       FROM document_shares s
       JOIN users u ON u.id = s.user_id
      WHERE s.document_id = ?
      ORDER BY u.name`,
    [documentId],
  );

  return rows.map((row) => ({
    userId: row.user_id,
    name: row.name,
    email: row.email,
    role: row.role,
  }));
}

export async function shareDocument(
  documentId: string,
  ownerId: string,
  email: string,
  role: ShareRole,
): Promise<Collaborator> {
  const loaded = await loadDocument(documentId, ownerId);
  if (!loaded) throw new AppError(404, "Document not found.");
  if (!loaded.access.canManage) throw new AppError(403, "Only the owner can share this document.");
  if (role !== "editor" && role !== "viewer") {
    throw new AppError(400, "Role must be editor or viewer.");
  }

  const target = await findUserRowByEmail(email);
  if (!target) {
    throw new AppError(404, `No account matches ${email}. Try one of the demo accounts.`);
  }
  if (target.id === ownerId) {
    throw new AppError(400, "You already own this document.");
  }

  await run(
    `INSERT INTO document_shares (id, document_id, user_id, role, created_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (document_id, user_id) DO UPDATE SET role = excluded.role`,
    [randomUUID(), documentId, target.id, role, new Date().toISOString()],
  );

  return { userId: target.id, name: target.name, email: target.email, role };
}

export async function unshareDocument(
  documentId: string,
  ownerId: string,
  collaboratorUserId: string,
): Promise<void> {
  const loaded = await loadDocument(documentId, ownerId);
  if (!loaded) throw new AppError(404, "Document not found.");
  if (!loaded.access.canManage) throw new AppError(403, "Only the owner can change access.");

  await run("DELETE FROM document_shares WHERE document_id = ? AND user_id = ?", [
    documentId,
    collaboratorUserId,
  ]);
}
