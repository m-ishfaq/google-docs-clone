"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2 } from "lucide-react";
import { Avatar } from "./avatar";

type DemoAccount = { readonly email: string; readonly name: string; readonly blurb: string };

export function LoginForm({
  demoAccounts,
  demoPassword,
}: {
  demoAccounts: readonly DemoAccount[];
  demoPassword: string;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  async function signIn(nextEmail: string, nextPassword: string, key: string) {
    setBusy(key);
    setError(null);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: nextEmail, password: nextPassword }),
      });

      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Could not sign in.");
        return;
      }

      router.replace("/docs");
      router.refresh();
    } catch {
      setError("Network error. Check your connection and try again.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mt-7">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void signIn(email, password, "form");
        }}
        className="space-y-3.5"
      >
        <label className="block">
          <span className="mb-1.5 block text-[13px] font-medium text-ink-soft">Email</span>
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            required
            placeholder="alex@ajaia.test"
            className="w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-sm outline-none placeholder:text-ink-faint focus:border-accent focus:ring-2 focus:ring-accent/15"
          />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-[13px] font-medium text-ink-soft">Password</span>
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            required
            placeholder="••••••••"
            className="w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-sm outline-none placeholder:text-ink-faint focus:border-accent focus:ring-2 focus:ring-accent/15"
          />
        </label>

        {error ? (
          <p role="alert" className="rounded-lg bg-[#f9e8e4] px-3 py-2 text-[13px] text-danger">
            {error}
          </p>
        ) : null}

        <button type="submit" disabled={busy !== null} className="btn btn-primary w-full">
          {busy === "form" ? <Loader2 size={15} className="animate-spin" /> : null}
          Sign in
          {busy !== "form" ? <ArrowRight size={15} /> : null}
        </button>
      </form>

      <div className="my-6 flex items-center gap-3">
        <span className="h-px flex-1 bg-line" />
        <span className="text-[11px] font-medium tracking-[0.14em] uppercase text-ink-faint">
          Demo accounts
        </span>
        <span className="h-px flex-1 bg-line" />
      </div>

      <div className="space-y-2">
        {demoAccounts.map((account) => (
          <button
            key={account.email}
            type="button"
            onClick={() => {
              setEmail(account.email);
              setPassword(demoPassword);
              void signIn(account.email, demoPassword, account.email);
            }}
            disabled={busy !== null}
            className="flex w-full items-center gap-3 rounded-lg border border-line bg-surface px-3 py-2.5 text-left transition hover:border-line-strong hover:bg-[#fbf9f5] disabled:opacity-60"
          >
            <Avatar name={account.name} size={32} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13.5px] font-medium">{account.name}</span>
              <span className="block truncate text-[12px] text-ink-faint">{account.blurb}</span>
            </span>
            {busy === account.email ? (
              <Loader2 size={15} className="animate-spin text-ink-faint" />
            ) : (
              <ArrowRight size={15} className="text-ink-faint" />
            )}
          </button>
        ))}
      </div>

      <p className="mt-5 text-[12px] leading-relaxed text-ink-faint">
        All demo accounts use the password <code className="font-mono">{demoPassword}</code>. Sessions
        are signed HTTP-only cookies; passwords are stored as scrypt hashes.
      </p>
    </div>
  );
}
