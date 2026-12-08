"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Loader2, LogOut, Repeat } from "lucide-react";
import { DEMO_PASSWORD } from "@/lib/demo";
import { Avatar } from "./avatar";

type Account = { id: string; name: string; email: string };

export function ProfileMenu({
  currentUser,
  align = "down",
  compact = false,
}: {
  currentUser: { id: string; name: string; email: string };
  align?: "down" | "up";
  compact?: boolean;
}) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [accounts, setAccounts] = useState<Account[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;

    function onClick(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => {
    if (!open || accounts) return;

    fetch("/api/users")
      .then((response) => response.json())
      .then((data: { users?: Account[] }) => setAccounts(data.users ?? []))
      .catch(() => setAccounts([]));
  }, [open, accounts]);

  async function switchTo(account: Account) {
    setBusy(account.id);
    setError(null);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // Demo accounts share a known password; this keeps a single auth path.
        body: JSON.stringify({ email: account.email, password: DEMO_PASSWORD }),
      });

      if (!response.ok) {
        setError("Could not switch account.");
        return;
      }

      setOpen(false);
      router.replace("/docs");
      router.refresh();
    } catch {
      setError("Network error while switching accounts.");
    } finally {
      setBusy(null);
    }
  }

  async function signOut() {
    setBusy("signout");
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    router.replace("/login");
    router.refresh();
  }

  const others = (accounts ?? []).filter((account) => account.id !== currentUser.id);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        className={`flex items-center gap-2 rounded-lg border border-transparent px-1.5 py-1 text-left transition hover:border-line hover:bg-[#efe9de] ${
          compact ? "" : "min-w-0"
        }`}
      >
        <Avatar name={currentUser.name} size={28} />
        {compact ? null : (
          <span className="hidden min-w-0 flex-col sm:flex">
            <span className="truncate text-[12.5px] font-medium leading-tight">
              {currentUser.name}
            </span>
            <span className="truncate text-[11px] leading-tight text-ink-faint">
              {currentUser.email}
            </span>
          </span>
        )}
        <ChevronDown size={14} className="shrink-0 text-ink-faint" />
      </button>

      {open ? (
        <div
          role="menu"
          className={`absolute z-40 w-64 rounded-xl border border-line bg-surface p-1.5 shadow-[0_12px_32px_rgba(20,18,16,0.16)] ${
            align === "up" ? "bottom-full mb-2 left-0" : "right-0 top-full mt-2"
          }`}
        >
          <div className="px-2 py-1.5">
            <p className="truncate text-[12.5px] font-medium">{currentUser.name}</p>
            <p className="truncate text-[11.5px] text-ink-faint">{currentUser.email}</p>
          </div>

          <div className="my-1 h-px bg-line" />

          <p className="flex items-center gap-1.5 px-2 py-1 text-[10.5px] font-semibold tracking-[0.1em] uppercase text-ink-faint">
            <Repeat size={11} /> Switch demo account
          </p>

          {accounts === null ? (
            <p className="px-2 py-1.5 text-[12px] text-ink-faint">Loading accounts…</p>
          ) : (
            others.map((account) => (
              <button
                key={account.id}
                type="button"
                role="menuitem"
                disabled={busy !== null}
                onClick={() => void switchTo(account)}
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition hover:bg-[#f3eee5] disabled:opacity-60"
              >
                <Avatar name={account.name} size={22} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12.5px]">{account.name}</span>
                  <span className="block truncate text-[10.5px] text-ink-faint">
                    {account.email}
                  </span>
                </span>
                {busy === account.id ? (
                  <Loader2 size={13} className="animate-spin text-ink-faint" />
                ) : null}
              </button>
            ))
          )}

          {error ? (
            <p role="alert" className="px-2 py-1.5 text-[11.5px] text-danger">
              {error}
            </p>
          ) : null}

          <div className="my-1 h-px bg-line" />

          <button
            type="button"
            role="menuitem"
            disabled={busy !== null}
            onClick={() => void signOut()}
            className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[12.5px] text-ink-soft transition hover:bg-[#f3eee5]"
          >
            {busy === "signout" ? (
              <Loader2 size={13} className="animate-spin" />
            ) : (
              <LogOut size={13} />
            )}
            Sign out
          </button>
        </div>
      ) : null}
    </div>
  );
}
