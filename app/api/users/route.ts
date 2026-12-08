import { NextResponse } from "next/server";
import { requireSessionUser } from "@/lib/auth";
import { errorResponse } from "@/lib/errors";
import { listDemoAccounts } from "@/lib/users";

/** Seeded accounts, used by the share picker and the account switcher. */
export async function GET() {
  try {
    await requireSessionUser();

    const rows = await listDemoAccounts();
    return NextResponse.json({
      users: rows.map((row) => ({ id: row.id, name: row.name, email: row.email })),
    });
  } catch (error) {
    return errorResponse(error);
  }
}
