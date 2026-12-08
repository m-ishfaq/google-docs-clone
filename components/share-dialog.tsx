"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Copy, Loader2, UserPlus, X } from "lucide-react";
import { Modal } from "./modal";
import { Avatar } from "./avatar";

type CollaboratorRole = "editor" | "viewer";

type Collaborator = {
  userId: string;
  name: string;
  email: string;
  role: CollaboratorRole;
};

type Owner = { userId: string; name: string; email: string };
type Account = { id: string; name: string; email: string };

export function ShareDialog({
  documentId,
  open,
  onClose,
  canManage,
}: {
  documentId: string;
  open: boolean;
  onClose: () => void;
  canManage: boolean;
}) {
  const [owner, setOwner] = useState<Owner | null>(null);
  const [collaborators, setCollaborators] = useState<Collaborator[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<CollaboratorRole>("editor");
  const [busy, setBusy] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [accounts, setAccounts] = useState<Account[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/documents/${documentId}/shares`);
      const data = (await response.json().catch(() => ({}))) as {
        owner?: Owner;
        collaborators?: Collaborator[];
        error?: string;
      };

      if (!response.ok) {
        setError(data.error ?? "Could not load sharing settings.");
        return;
      }

      setOwner(data.owner ?? null);
      setCollaborators(data.collaborators ?? []);
    } catch {
      setError("Network error while loading sharing settings.");
    } finally {
      setLoading(false);
    }
  }, [documentId]);

  useEffect(() => {
    if (open) void load();
  }, [open, load]);

  useEffect(() => {
    if (!open) return;

    fetch("/api/users")
      .then((response) => response.json())
      .then((data: { users?: Account[] }) => setAccounts(data.users ?? []))
      .catch(() => setAccounts([]));
  }, [open]);

  async function invite(event: React.FormEvent) {
    event.preventDefault();
    const target = email.trim();
    if (!target) return;

    setBusy("invite");
    setError(null);

    try {
      const response = await fetch(`/api/documents/${documentId}/shares`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: target, role }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        collaborators?: Collaborator[];
        error?: string;
      };

      if (!response.ok) {
        setError(data.error ?? "Could not share this document.");
        return;
      }

      setCollaborators(data.collaborators ?? []);
      setEmail("");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  async function changeRole(collaborator: Collaborator, nextRole: CollaboratorRole) {
    setBusy(collaborator.userId);
    setError(null);

    try {
      const response = await fetch(`/api/documents/${documentId}/shares`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: collaborator.email, role: nextRole }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        collaborators?: Collaborator[];
        error?: string;
      };

      if (!response.ok) {
        setError(data.error ?? "Could not change access.");
        return;
      }

      setCollaborators(data.collaborators ?? []);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  async function remove(collaborator: Collaborator) {
    setBusy(collaborator.userId);
    setError(null);

    try {
      const response = await fetch(
        `/api/documents/${documentId}/shares?userId=${encodeURIComponent(collaborator.userId)}`,
        { method: "DELETE" },
      );
      const data = (await response.json().catch(() => ({}))) as {
        collaborators?: Collaborator[];
        error?: string;
      };

      if (!response.ok) {
        setError(data.error ?? "Could not remove access.");
        return;
      }

      setCollaborators(data.collaborators ?? []);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  const available = accounts.filter(
    (account) =>
      account.email.toLowerCase() !== owner?.email.toLowerCase() &&
      !collaborators.some(
        (collaborator) => collaborator.email.toLowerCase() === account.email.toLowerCase(),
      ),
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Share document"
      description={
        canManage
          ? "Invite a demo account by email. Editors can change content; viewers are read-only."
          : "Only the owner can change who has access."
      }
    >
      {canManage ? (
        <form onSubmit={invite} className="flex flex-col gap-2 sm:flex-row">
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="teammate@example.com"
            aria-label="Email address to share with"
            list="share-user-options"
            className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-3 py-2 text-[13px] outline-none placeholder:text-ink-faint focus:border-accent focus:ring-2 focus:ring-accent/15"
          />
          <datalist id="share-user-options">
            {accounts.map((account) => (
              <option key={account.id} value={account.email}>
                {account.name}
              </option>
            ))}
          </datalist>
          <select
            value={role}
            onChange={(event) => setRole(event.target.value as CollaboratorRole)}
            aria-label="Access level"
            className="rounded-lg border border-line bg-surface px-2.5 py-2 text-[13px] outline-none focus:border-accent"
          >
            <option value="editor">Can edit</option>
            <option value="viewer">View only</option>
          </select>
          <button type="submit" disabled={busy !== null} className="btn btn-primary">
            {busy === "invite" ? <Loader2 size={14} className="animate-spin" /> : <UserPlus size={14} />}
            Invite
          </button>
        </form>
      ) : null}

      {canManage && available.length > 0 ? (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-ink-faint">Quick add:</span>
          {available.map((account) => (
            <button
              key={account.id}
              type="button"
              onClick={() => setEmail(account.email)}
              className="flex items-center gap-1.5 rounded-full border border-line bg-surface py-0.5 pr-2.5 pl-0.5 text-[11.5px] text-ink-soft transition hover:border-line-strong hover:bg-[#f7f2e9]"
            >
              <Avatar name={account.name} size={18} />
              {account.name}
            </button>
          ))}
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="mt-3 rounded-lg bg-[#f9e8e4] px-3 py-2 text-[12.5px] text-danger">
          {error}
        </p>
      ) : null}

      <div className="mt-5">
        <p className="mb-2 text-[11px] font-semibold tracking-[0.1em] uppercase text-ink-faint">
          People with access
        </p>

        {loading ? (
          <div className="flex items-center gap-2 py-3 text-[13px] text-ink-faint">
            <Loader2 size={14} className="animate-spin" /> Loading…
          </div>
        ) : (
          <ul className="divide-y divide-line rounded-lg border border-line">
            {owner ? (
              <li className="flex items-center gap-3 px-3 py-2.5">
                <Avatar name={owner.name} size={28} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium">{owner.name}</span>
                  <span className="block truncate text-[11.5px] text-ink-faint">{owner.email}</span>
                </span>
                <span className="text-[11.5px] text-ink-faint">Owner</span>
              </li>
            ) : null}

            {collaborators.map((collaborator) => (
              <li key={collaborator.userId} className="flex items-center gap-3 px-3 py-2.5">
                <Avatar name={collaborator.name} size={28} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium">{collaborator.name}</span>
                  <span className="block truncate text-[11.5px] text-ink-faint">
                    {collaborator.email}
                  </span>
                </span>

                {canManage ? (
                  <>
                    <select
                      value={collaborator.role}
                      disabled={busy !== null}
                      onChange={(event) =>
                        void changeRole(collaborator, event.target.value as CollaboratorRole)
                      }
                      aria-label={`Access level for ${collaborator.name}`}
                      className="rounded-md border border-line bg-surface px-2 py-1 text-[12px] outline-none focus:border-accent"
                    >
                      <option value="editor">Can edit</option>
                      <option value="viewer">View only</option>
                    </select>
                    <button
                      type="button"
                      title={`Remove ${collaborator.name}`}
                      disabled={busy !== null}
                      onClick={() => void remove(collaborator)}
                      className="rounded-md p-1 text-ink-faint transition hover:bg-[#f6e5e1] hover:text-danger"
                    >
                      {busy === collaborator.userId ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <X size={14} />
                      )}
                    </button>
                  </>
                ) : (
                  <span className="rounded-full border border-[#e6d7b8] bg-[#f4ecdc] px-2 py-0.5 text-[11px] font-medium text-[#7a5a1e]">
                    {collaborator.role === "editor" ? "Can edit" : "View only"}
                  </span>
                )}
              </li>
            ))}

            {collaborators.length === 0 ? (
              <li className="px-3 py-3 text-[12.5px] text-ink-faint">
                No one else has access yet.
              </li>
            ) : null}
          </ul>
        )}

        <div className="mt-3 flex items-center justify-between gap-3">
          <p className="text-[11.5px] leading-relaxed text-ink-faint">
            The link alone does not grant access.
          </p>
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(window.location.href);
                setCopied(true);
                setTimeout(() => setCopied(false), 1600);
              } catch {
                setError("Could not copy the link.");
              }
            }}
            className="btn btn-ghost py-1.5 text-[12px]"
          >
            {copied ? <Check size={13} /> : <Copy size={13} />}
            {copied ? "Copied" : "Copy link"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
