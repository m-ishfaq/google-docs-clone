import { describe, expect, it } from "vitest";
import { resolveAccess } from "@/lib/access";

describe("resolveAccess", () => {
  it("gives the owner full access, including sharing control", () => {
    const access = resolveAccess("owner-1", [], "owner-1");
    expect(access).toEqual({
      role: "owner",
      canView: true,
      canEdit: true,
      canManage: true,
    });
  });

  it("lets editors change content but not manage sharing", () => {
    const access = resolveAccess("owner-1", [{ userId: "user-2", role: "editor" }], "user-2");
    expect(access).toEqual({
      role: "editor",
      canView: true,
      canEdit: true,
      canManage: false,
    });
  });

  it("makes viewers read-only", () => {
    const access = resolveAccess("owner-1", [{ userId: "user-3", role: "viewer" }], "user-3");
    expect(access?.canView).toBe(true);
    expect(access?.canEdit).toBe(false);
    expect(access?.canManage).toBe(false);
  });

  it("returns nothing for someone the document was not shared with", () => {
    const access = resolveAccess("owner-1", [{ userId: "user-2", role: "editor" }], "stranger");
    expect(access).toBeNull();
  });
});
