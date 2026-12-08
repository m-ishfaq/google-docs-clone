import { NextResponse } from "next/server";
import { requireSessionUser } from "@/lib/auth";
import { errorResponse } from "@/lib/errors";
import { createDocument, listDocumentsForUser } from "@/lib/repository";

export async function GET() {
  try {
    const user = await requireSessionUser();
    const documents = await listDocumentsForUser(user.id);
    return NextResponse.json({ documents });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireSessionUser();
    const body = (await request.json().catch(() => ({}))) as { title?: unknown };
    const title = typeof body.title === "string" ? body.title : undefined;

    const document = await createDocument(user.id, { title });
    return NextResponse.json({ document }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
