import { NextResponse } from "next/server";
import { requireSessionUser } from "@/lib/auth";
import { AppError, errorResponse } from "@/lib/errors";
import {
  getDocumentForUser,
  listCollaborators,
  shareDocument,
  unshareDocument,
} from "@/lib/repository";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const user = await requireSessionUser();
    const { id } = await context.params;

    const document = await getDocumentForUser(id, user.id);
    if (!document) throw new AppError(404, "Document not found.");

    const collaborators = await listCollaborators(id);
    return NextResponse.json({
      owner: { userId: document.ownerId, name: document.ownerName, email: document.ownerEmail },
      collaborators,
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const user = await requireSessionUser();
    const { id } = await context.params;

    const body = (await request.json().catch(() => null)) as
      | { email?: unknown; role?: unknown }
      | null;

    const email = typeof body?.email === "string" ? body.email.trim() : "";
    const role = body?.role === "viewer" ? "viewer" : "editor";

    if (!email) throw new AppError(400, "Enter the email of the person you want to share with.");

    const collaborator = await shareDocument(id, user.id, email, role);
    const collaborators = await listCollaborators(id);

    return NextResponse.json({ collaborator, collaborators }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const user = await requireSessionUser();
    const { id } = await context.params;

    const userId = new URL(request.url).searchParams.get("userId");
    if (!userId) throw new AppError(400, "userId is required.");

    await unshareDocument(id, user.id, userId);
    const collaborators = await listCollaborators(id);

    return NextResponse.json({ collaborators });
  } catch (error) {
    return errorResponse(error);
  }
}
