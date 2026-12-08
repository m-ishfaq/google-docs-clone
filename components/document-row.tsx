"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  FileText,
  Link2,
  Loader2,
  MoreHorizontal,
  Pencil,
  Trash2,
  Users,
} from "lucide-react";
import type { DocumentSummary } from "@/lib/repository";
import { formatRelativeTime } from "@/lib/format";
import { Modal } from "./modal";

function RoleBadge({ role }: { role: DocumentSummary["role"] }) {
  const styles =
    role === "viewer"
      ? "bg-[#f4ecdc] text-[#7a5a1e] border-[#e6d7b8]"
      : "bg-accent-soft text-accent border-[#cfe0d6]";

  return (
    <span className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${styles}`}>
      {role === "viewer" ? "View only" : "Can edit"}
    </span>
  );
}

export function DocumentRow({ doc }: { doc: DocumentSummary }) {
  const router = useRouter();
  const actionsRef = useRef<HTMLDivElement>(null);

  const [menuOpen, setMenuOpen] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [draftTitle, setDraftTitle] = useState(doc.title);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const isOwner = doc.role === "owner";

  useEffect(() => {
    if (!menuOpen) return;

    function onPointerDown(event: MouseEvent) {
      if (!actionsRef.current?.contains(event.target as Node)) setMenuOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [menuOpen]);

  async function rename() {
    const title = draftTitle.trim();
    if (!title) {
      setError("A document needs a title.");
      return;
    }

    setBusy(true);
    setError(null);

    try {
      const response = await fetch(`/api/documents/${doc.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title }),
      });

      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? "Could not rename this document.");
        return;
      }

      setRenameOpen(false);
      router.refresh();
    } catch {
      setError("Network error while renaming.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    setError(null);

    try {
      const response = await fetch(`/api/documents/${doc.id}`, { method: "DELETE" });
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? "Could not delete this document.");
        return;
      }

      setDeleteOpen(false);
      router.refresh();
    } catch {
      setError("Network error while deleting.");
    } finally {
      setBusy(false);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/docs/${doc.id}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setError("Could not copy the link.");
    }
    setMenuOpen(false);
  }

  return (
    <>
      <div className="group relative flex items-center gap-3.5 rounded-xl border border-line bg-surface px-4 py-3.5 transition hover:border-line-strong hover:shadow-[0_2px_10px_rgba(25,24,22,0.06)]">
        <Link
          href={`/docs/${doc.id}`}
          aria-label={`Open ${doc.title}`}
          className="absolute inset-0 z-0 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/30"
        />

        <span className="pointer-events-none relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#f3eee5] text-ink-soft">
          <FileText size={17} />
        </span>

        <span className="pointer-events-none relative z-10 min-w-0 flex-1">
          <span className="block truncate text-[14.5px] font-medium group-hover:text-accent">
            {doc.title}
          </span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[12px] text-ink-faint">
            {isOwner ? (
              <span>Edited {formatRelativeTime(doc.updatedAt)}</span>
            ) : (
              <>
                <span>Owned by {doc.ownerName}</span>
                <span>· Edited {formatRelativeTime(doc.updatedAt)}</span>
              </>
            )}
          </span>
        </span>

        <span className="relative z-10 flex shrink-0 items-center gap-2">
          {isOwner && doc.collaboratorCount > 0 ? (
            <span className="pointer-events-none hidden items-center gap-1 text-[11.5px] text-ink-faint sm:inline-flex">
              <Users size={13} />
              {doc.collaboratorCount}
            </span>
          ) : null}
          {!isOwner ? <RoleBadge role={doc.role} /> : null}

          <div ref={actionsRef} className="relative">
            <button
              type="button"
              aria-label={`Actions for ${doc.title}`}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                setMenuOpen((open) => !open);
              }}
              className="rounded-md p-1 text-ink-faint transition hover:bg-[#efe9de] hover:text-ink"
            >
              <MoreHorizontal size={16} />
            </button>

            {menuOpen ? (
              <div
                role="menu"
                className="absolute right-0 top-8 z-30 w-44 rounded-lg border border-line bg-surface py-1 shadow-lg"
              >
                {doc.canEdit ? (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setDraftTitle(doc.title);
                      setRenameOpen(true);
                      setMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] transition hover:bg-[#f3eee5]"
                  >
                    <Pencil size={13} /> Rename
                  </button>
                ) : null}
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => void copyLink()}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] transition hover:bg-[#f3eee5]"
                >
                  {copied ? <Check size={13} /> : <Link2 size={13} />}
                  {copied ? "Link copied" : "Copy link"}
                </button>
                {doc.canManage ? (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setDeleteOpen(true);
                      setMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-danger transition hover:bg-[#f6e5e1]"
                  >
                    <Trash2 size={13} /> Delete
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        </span>
      </div>

      <Modal
        open={renameOpen}
        onClose={() => {
          setRenameOpen(false);
          setError(null);
        }}
        title="Rename document"
        width="sm"
      >
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void rename();
          }}
          className="space-y-3"
        >
          <input
            value={draftTitle}
            onChange={(event) => setDraftTitle(event.target.value)}
            maxLength={200}
            autoFocus
            aria-label="Document title"
            className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-[13.5px] outline-none focus:border-accent focus:ring-2 focus:ring-accent/15"
          />
          {error ? (
            <p role="alert" className="text-[12.5px] text-danger">
              {error}
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setRenameOpen(false)}
            >
              Cancel
            </button>
            <button type="submit" disabled={busy} className="btn btn-primary">
              {busy ? <Loader2 size={14} className="animate-spin" /> : null}
              Save
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete document?"
        description="This permanently removes the document and everyone's access to it."
        width="sm"
      >
        {error ? (
          <p role="alert" className="mb-3 text-[12.5px] text-danger">
            {error}
          </p>
        ) : null}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={() => setDeleteOpen(false)}>
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void remove()}
            disabled={busy}
            className="btn bg-danger text-white hover:bg-[#82291c]"
          >
            {busy ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
            Delete
          </button>
        </div>
      </Modal>

      {copied ? (
        <span className="sr-only" role="status">
          Link copied
        </span>
      ) : null}
    </>
  );
}
