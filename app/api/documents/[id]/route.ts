import { NextResponse } from "next/server";
import { requireSessionUser } from "@/lib/auth";
import { AppError, errorResponse } from "@/lib/errors";
import { deleteDocument, getDocumentForUser, updateDocument } from "@/lib/repository";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const user = await requireSessionUser();
    const { id } = await context.params;

    const document = await getDocumentForUser(id, user.id);
    if (!document) throw new AppError(404, "Document not found, or you do not have access to it.");

    return NextResponse.json({ document });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const user = await requireSessionUser();
    const { id } = await context.params;

    const body = (await request.json().catch(() => null)) as
      | { title?: unknown; content?: unknown }
      | null;

    if (!body) throw new AppError(400, "Request body must be JSON.");

    const document = await updateDocument(id, user.id, {
      title: typeof body.title === "string" ? body.title : undefined,
      content: typeof body.content === "string" ? body.content : undefined,
    });

    return NextResponse.json({ document });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const user = await requireSessionUser();
    const { id } = await context.params;

    await deleteDocument(id, user.id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
