import { NextResponse } from "next/server";
import { requireSessionUser } from "@/lib/auth";
import { AppError, errorResponse } from "@/lib/errors";
import { MAX_UPLOAD_BYTES, fileToDocumentHtml } from "@/lib/content";
import { createDocument } from "@/lib/repository";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const user = await requireSessionUser();

    const form = await request.formData().catch(() => null);
    if (!form) throw new AppError(400, "Upload must be multipart form data.");

    const file = form.get("file");
    if (!(file instanceof File)) throw new AppError(400, "Choose a file to upload first.");
    if (file.size === 0) throw new AppError(400, "That file looks empty.");
    if (file.size > MAX_UPLOAD_BYTES) throw new AppError(413, "Files must be 5 MB or smaller.");

    const buffer = Buffer.from(await file.arrayBuffer());

    let converted: { title: string; html: string };
    try {
      converted = await fileToDocumentHtml(file.name, buffer, file.type);
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw new AppError(400, `We couldn't read ${file.name}. Try re-saving it and uploading again.`);
    }

    const document = await createDocument(user.id, {
      title: converted.title,
      content: converted.html,
    });

    return NextResponse.json({ document }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
