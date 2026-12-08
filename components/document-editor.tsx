"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Loader2,
  MoreHorizontal,
  Share2,
  Trash2,
} from "lucide-react";
import type { DocumentDetail } from "@/lib/repository";
import { formatRelativeTime } from "@/lib/format";
import { Avatar } from "./avatar";
import { EditorToolbar } from "./editor-toolbar";
import { Modal } from "./modal";
import { ShareDialog } from "./share-dialog";

type SaveStatus = "saved" | "dirty" | "saving" | "error";

function stripHtml(html: string): string {
  return html
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function countWords(html: string): number {
  const text = stripHtml(html);
  return text ? text.split(" ").length : 0;
}

/** Empty paragraphs and surrounding whitespace should not count as a change. */
function normalizeHtml(html: string): string {
  return html.replace(/<p>\s*<\/p>/gi, "").trim();
}

function SaveStatusLabel({ status }: { status: SaveStatus }) {
  if (status === "saving") {
    return (
      <span className="flex items-center gap-1.5 text-[12px] text-ink-faint">
        <Loader2 size={12} className="animate-spin" /> Saving…
      </span>
    );
  }
  if (status === "dirty") {
    return (
      <span className="flex items-center gap-1.5 text-[12px] text-ink-faint">
        <span className="h-1.5 w-1.5 rounded-full bg-[#b9954a]" /> Unsaved
        changes
      </span>
    );
  }
  if (status === "error") {
    return (
      <span className="flex items-center gap-1.5 text-[12px] text-danger">
        <AlertCircle size={12} /> Save failed — retrying
      </span>
    );
  }
  return (
    <span className="flex items-center gap-1.5 text-[12px] text-ink-faint">
      <Check size={12} /> Saved
    </span>
  );
}

export function DocumentEditor({
  initialDocument,
  currentUser,
}: {
  initialDocument: DocumentDetail;
  currentUser: { id: string; name: string; email: string };
}) {
  const router = useRouter();
  const documentId = initialDocument.id;
  const canEdit = initialDocument.canEdit;
  const canManage = initialDocument.canManage;

  const [title, setTitle] = useState(initialDocument.title);
  const [status, setStatus] = useState<SaveStatus>("saved");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [wordCount, setWordCount] = useState(() =>
    countWords(initialDocument.content),
  );
  const [lastEdited, setLastEdited] = useState(initialDocument.updatedAt);
  const [shareOpen, setShareOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const pendingRef = useRef<{ title?: string; content?: string }>({});
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savingRef = useRef(false);
  const flushRef = useRef<() => Promise<void>>(async () => {});
  const lastSavedContent = useRef(normalizeHtml(initialDocument.content));

  function scheduleFlush(delay = 800) {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      saveTimer.current = null;
      void flushRef.current();
    }, delay);
  }

  async function flush() {
    // Viewers must never write: opening a document can emit an editor update,
    // and Ctrl/Cmd+S is bound globally.
    if (!canEdit) return;
    if (savingRef.current) return;

    const payload = pendingRef.current;
    const hasWork =
      typeof payload.title === "string" || typeof payload.content === "string";
    if (!hasWork) {
      setStatus("saved");
      return;
    }

    pendingRef.current = {};
    savingRef.current = true;
    setStatus("saving");

    try {
      const response = await fetch(`/api/documents/${documentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (response.status === 401) {
        router.replace("/login");
        return;
      }

      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        document?: { updatedAt?: string };
      };
      if (!response.ok)
        throw new Error(data.error ?? "The document could not be saved.");

      if (data.document?.updatedAt) setLastEdited(data.document.updatedAt);
      if (typeof payload.content === "string") {
        lastSavedContent.current = normalizeHtml(payload.content);
      }
      setSaveError(null);
      const stillPending =
        pendingRef.current.title !== undefined ||
        pendingRef.current.content !== undefined;
      setStatus(stillPending ? "dirty" : "saved");
      if (stillPending) scheduleFlush(0);
    } catch (error) {
      pendingRef.current = { ...payload, ...pendingRef.current };
      setSaveError(
        error instanceof Error
          ? error.message
          : "The document could not be saved.",
      );
      setStatus("error");
      scheduleFlush(4000);
    } finally {
      savingRef.current = false;
    }
  }

  flushRef.current = flush;

  const handleEditorUpdate = useCallback(
    (html: string) => {
      // Tiptap can emit an update when the document is first created/loaded, so
      // read-only viewers are filtered here rather than relying on the server's 403.
      if (!canEdit) return;
      // Ignore that initial update for editors too, and drop a pending save if
      // the user typed and then reverted to exactly what is stored.
      if (normalizeHtml(html) === lastSavedContent.current) {
        delete pendingRef.current.content;
        return;
      }

      pendingRef.current.content = html;
      setStatus("dirty");
      setWordCount(countWords(html));
      scheduleFlush();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [canEdit],
  );

  const editor = useEditor({
    immediatelyRender: false,
    editable: canEdit,
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] } }),
      Placeholder.configure({
        placeholder: canEdit
          ? "Start writing. Use the toolbar for headings, lists and emphasis."
          : "This document is empty.",
      }),
    ],
    content: initialDocument.content || "<p></p>",
    editorProps: {
      attributes: {
        class: "doc-content",
        "aria-label": "Document content",
        spellcheck: "true",
      },
    },
    onUpdate: ({ editor: current }) => handleEditorUpdate(current.getHTML()),
  });

  // Cmd/Ctrl+S flushes immediately instead of waiting for the debounce.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        void flushRef.current();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Warn before closing the tab with unsaved changes.
  useEffect(() => {
    if (status === "saved") return;
    function beforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
    }
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [status]);

  useEffect(() => {
    if (!menuOpen) return;
    const close = () => setMenuOpen(false);
    window.addEventListener("click", close);
    return () => window.removeEventListener("click", close);
  }, [menuOpen]);

  async function deleteDocument() {
    setDeleting(true);
    setDeleteError(null);

    try {
      const response = await fetch(`/api/documents/${documentId}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        setDeleteError(data.error ?? "Could not delete this document.");
        return;
      }

      router.push("/docs");
      router.refresh();
    } catch {
      setDeleteError("Network error while deleting.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 border-b border-line bg-paper/92 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-275 items-center gap-3 px-4 sm:px-6">
          <Link
            href="/docs"
            title="Back to documents"
            className="rounded-md p-1.5 text-ink-soft transition hover:bg-[#efe9de] hover:text-ink"
          >
            <ArrowLeft size={17} />
          </Link>

          <input
            value={title}
            onChange={(event) => {
              const next = event.target.value;
              setTitle(next);
              if (!canEdit) return;
              pendingRef.current.title = next.trim() || "Untitled document";
              setStatus("dirty");
              scheduleFlush();
            }}
            onBlur={() => {
              if (!title.trim()) setTitle("Untitled document");
            }}
            readOnly={!canEdit}
            maxLength={200}
            aria-label="Document title"
            spellCheck={false}
            className="min-w-0 flex-1 truncate rounded-md border border-transparent bg-transparent px-1.5 py-1 font-display text-[17px] outline-none transition hover:border-line focus:border-line-strong focus:bg-surface read-only:hover:border-transparent read-only:focus:bg-transparent"
          />

          {canEdit ? (
            <div className="hidden items-center gap-3 sm:flex">
              <SaveStatusLabel status={status} />
            </div>
          ) : null}

          {!canManage ? (
            <span
              className={`rounded-full border px-2.5 py-1 text-[11.5px] font-medium ${
                canEdit
                  ? "border-[#cfe0d6] bg-accent-soft text-accent"
                  : "border-[#e6d7b8] bg-[#f4ecdc] text-[#7a5a1e]"
              }`}
            >
              {canEdit ? "Can edit" : "View only"}
            </span>
          ) : null}

          {canManage ? (
            <button
              type="button"
              onClick={() => setShareOpen(true)}
              className="btn btn-primary h-8 px-3 text-[12.5px]"
            >
              <Share2 size={14} />
              <span className="hidden sm:inline">Share</span>
            </button>
          ) : (
            <span
              className="hidden items-center gap-1.5 text-[11.5px] text-ink-faint sm:flex"
              title="Only the owner can change who has access"
            >
              <Share2 size={13} />
              {initialDocument.collaboratorCount === 0
                ? "Not shared"
                : `Shared with ${initialDocument.collaboratorCount}`}
            </span>
          )}

          <div className="hidden sm:block">
            <Avatar name={currentUser.name} size={26} />
          </div>

          {canManage ? (
            <div className="relative">
              <button
                type="button"
                aria-label="More actions"
                aria-haspopup="menu"
                onClick={(event) => {
                  event.stopPropagation();
                  setMenuOpen((open) => !open);
                }}
                className="rounded-md p-1.5 text-ink-soft transition hover:bg-[#efe9de] hover:text-ink"
              >
                <MoreHorizontal size={17} />
              </button>

              {menuOpen ? (
                <div
                  role="menu"
                  className="absolute right-0 top-9 z-30 w-44 rounded-lg border border-line bg-surface py-1 shadow-lg"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      setDeleteOpen(true);
                    }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-danger transition hover:bg-[#f6e5e1]"
                  >
                    <Trash2 size={14} /> Delete document
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        {canEdit && editor ? (
          <div className="mx-auto max-w-275 border-t border-line/70 px-4 py-1.5 sm:px-6">
            <EditorToolbar editor={editor} />
          </div>
        ) : null}
      </header>

      <main className="flex-1 px-3 py-6 sm:px-6 sm:py-8">
        <div className="mx-auto max-w-215">
          {!canEdit ? (
            <div className="mb-3 flex items-start gap-2 rounded-lg border border-[#e6d7b8] bg-[#faf3e5] px-3.5 py-2.5 text-[12.5px] text-[#7a5a1e]">
              <AlertCircle size={14} className="mt-px shrink-0" />
              <span>
                You have view-only access to this document. Ask{" "}
                {initialDocument.ownerName} to upgrade you to editor to make
                changes.
              </span>
            </div>
          ) : null}

          {saveError ? (
            <div
              role="alert"
              className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#e9c9c1] bg-[#fbebe7] px-3.5 py-2.5 text-[12.5px] text-danger"
            >
              <span>{saveError}</span>
              <button
                type="button"
                onClick={() => void flushRef.current()}
                className="rounded-md border border-[#e0b8ae] px-2 py-1 text-[11.5px] font-medium transition hover:bg-[#f3d9d2]"
              >
                Retry now
              </button>
            </div>
          ) : null}

          <article className="min-h-[72vh] rounded-lg border border-line bg-surface px-6 py-9 shadow-[0_1px_3px_rgba(25,24,22,0.05)] sm:px-14 sm:py-14">
            {editor ? (
              <EditorContent editor={editor} />
            ) : (
              <p className="text-[13px] text-ink-faint">Loading editor…</p>
            )}
          </article>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1 text-[11.5px] text-ink-faint">
            <span>
              Owned by {initialDocument.ownerName}
              {initialDocument.ownerEmail
                ? ` · ${initialDocument.ownerEmail}`
                : ""}{" "}
              · Last edited {formatRelativeTime(lastEdited)}
            </span>
            <span>
              {wordCount} {wordCount === 1 ? "word" : "words"}
            </span>
          </div>
        </div>
      </main>

      <ShareDialog
        documentId={documentId}
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        canManage={canManage}
      />

      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete document?"
        description="This permanently removes the document and everyone's access to it."
        width="sm"
      >
        {deleteError ? (
          <p role="alert" className="mb-3 text-[12.5px] text-danger">
            {deleteError}
          </p>
        ) : null}
        <div className="flex justify-end gap-2">
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => setDeleteOpen(false)}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void deleteDocument()}
            disabled={deleting}
            className="btn bg-danger text-white hover:bg-[#82291c]"
          >
            {deleting ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <Trash2 size={14} />
            )}
            Delete
          </button>
        </div>
      </Modal>
    </div>
  );
}
