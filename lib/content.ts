import sanitizeHtml from "sanitize-html";
import { marked } from "marked";
import mammoth from "mammoth";
import { AppError } from "./errors";

/**
 * Documents are stored as HTML (what Tiptap produces). Anything that enters the
 * database — from the editor or from a file import — passes through the same
 * allowlist, so stored HTML is always safe to render.
 */
const ALLOWED_TAGS = [
  "p", "br", "b", "strong", "i", "em", "u", "s", "code", "pre",
  "h1", "h2", "h3", "ul", "ol", "li", "blockquote", "a", "hr",
];

export function sanitizeDocumentHtml(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: { a: ["href", "target", "rel"] },
    allowedSchemes: ["http", "https", "mailto"],
    transformTags: {
      a: sanitizeHtml.simpleTransform("a", { rel: "noopener noreferrer", target: "_blank" }),
    },
  });
}

export const ACCEPTED_UPLOAD_EXTENSIONS = [".txt", ".md", ".docx"] as const;
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

const TEXT_MIME_TYPES = new Set([
  "",
  "text/plain",
  "text/markdown",
  "text/x-markdown",
  "application/octet-stream",
]);

const DOCX_MIME_TYPES = new Set([
  "",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/octet-stream",
  "application/zip",
]);

/** Validates the browser-reported MIME type, extension and file signature together. */
function assertUploadLooksValid(filename: string, mimeType: string, buffer: Buffer) {
  const lower = filename.toLowerCase();

  if (lower.endsWith(".docx")) {
    if (!DOCX_MIME_TYPES.has(mimeType.toLowerCase())) {
      throw new AppError(400, "That .docx file has an unexpected content type.");
    }
    // .docx is a zip archive: it must start with the PK signature.
    if (buffer.length < 2 || buffer[0] !== 0x50 || buffer[1] !== 0x4b) {
      throw new AppError(400, "That file is not a valid .docx document.");
    }
    return;
  }

  if (!TEXT_MIME_TYPES.has(mimeType.toLowerCase())) {
    throw new AppError(400, "That file does not look like plain text or Markdown.");
  }
  // A NUL byte means we were handed a binary file with a text extension.
  if (buffer.subarray(0, 8192).includes(0)) {
    throw new AppError(400, "That file looks binary. Upload a .txt or .md text file instead.");
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function plainTextToHtml(text: string): string {
  return text
    .split(/\r?\n\s*\r?\n/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => `<p>${escapeHtml(block).replace(/\r?\n/g, "<br />")}</p>`)
    .join("");
}

export function titleFromFilename(filename: string): string {
  const withoutExtension = filename.replace(/\.[^.]+$/, "");
  const cleaned = withoutExtension.replace(/[_-]+/g, " ").trim();
  return (cleaned || "Imported document").slice(0, 200);
}

/**
 * Converts an uploaded file into editable document HTML.
 * Returns the HTML plus the title derived from the filename.
 */
export async function fileToDocumentHtml(
  filename: string,
  buffer: Buffer,
  mimeType = "",
): Promise<{ title: string; html: string }> {
  const lower = filename.toLowerCase();

  if (!ACCEPTED_UPLOAD_EXTENSIONS.some((extension) => lower.endsWith(extension))) {
    throw new AppError(
      400,
      `Unsupported file type. Upload ${ACCEPTED_UPLOAD_EXTENSIONS.join(", ")}.`,
    );
  }

  assertUploadLooksValid(filename, mimeType, buffer);

  let html: string;

  if (lower.endsWith(".docx")) {
    const result = await mammoth.convertToHtml({ buffer });
    html = result.value;
  } else if (lower.endsWith(".md")) {
    html = await marked.parse(buffer.toString("utf8"), { async: false });
  } else {
    html = plainTextToHtml(buffer.toString("utf8"));
  }

  return { title: titleFromFilename(filename), html: sanitizeDocumentHtml(html) };
}
