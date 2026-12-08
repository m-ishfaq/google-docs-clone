/**
 * Access control is kept as a pure function so the rules are obvious and
 * directly unit-tested (see tests/access.test.ts), independent of SQL.
 */

export type ShareRole = "editor" | "viewer";
export type AccessRole = "owner" | ShareRole;

export type Access = {
  role: AccessRole;
  canView: boolean;
  canEdit: boolean;
  canManage: boolean; // invite / remove collaborators, delete, rename owner-side
};

export function resolveAccess(
  ownerId: string,
  shares: { userId: string; role: ShareRole }[],
  userId: string,
): Access | null {
  if (ownerId === userId) {
    return { role: "owner", canView: true, canEdit: true, canManage: true };
  }

  const share = shares.find((entry) => entry.userId === userId);
  if (!share) return null;

  return {
    role: share.role,
    canView: true,
    canEdit: share.role === "editor",
    canManage: false,
  };
}
