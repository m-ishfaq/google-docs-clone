"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Loader2, Search, X } from "lucide-react";

const DEBOUNCE_MS = 300;

/**
 * Live search: as the user types, the query is committed to the URL after a
 * short pause, which re-renders the server component with fresh results.
 * Enter searches immediately; Escape clears.
 */
export function DocumentSearch({ initialQuery, view }: { initialQuery: string; view: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [value, setValue] = useState(initialQuery);
  const [isPending, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const queryInUrl = searchParams.get("q") ?? "";
  const latestQuery = useRef(queryInUrl);
  latestQuery.current = queryInUrl;
  const committed = useRef(initialQuery);

  // Sync the input when the URL changes from elsewhere (nav, clear), but never
  // clobber characters typed while an earlier search was still rendering.
  useEffect(() => {
    if (initialQuery !== committed.current) {
      committed.current = initialQuery;
      setValue(initialQuery);
    }
  }, [initialQuery]);

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  function commit(next: string) {
    const params = new URLSearchParams(Array.from(searchParams.entries()));
    const trimmed = next.trim();
    committed.current = trimmed;

    if (trimmed) params.set("q", trimmed);
    else params.delete("q");

    if (view !== "home") params.set("view", view);
    else params.delete("view");

    const query = params.toString();
    startTransition(() => {
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    });
  }

  function schedule(next: string) {
    setValue(next);
    if (timer.current) clearTimeout(timer.current);

    timer.current = setTimeout(() => {
      if (next.trim() !== latestQuery.current) commit(next);
    }, DEBOUNCE_MS);
  }

  function clear() {
    if (timer.current) clearTimeout(timer.current);
    setValue("");
    commit("");
  }

  return (
    <div role="search" className="relative mt-6 max-w-md">
      <Search
        size={15}
        aria-hidden
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint"
      />

      <input
        type="search"
        value={value}
        onChange={(event) => schedule(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            if (timer.current) clearTimeout(timer.current);
            commit(value);
          }
          if (event.key === "Escape") {
            event.preventDefault();
            clear();
          }
        }}
        placeholder="Search documents by title…"
        aria-label="Search documents"
        autoComplete="off"
        className="w-full rounded-lg border border-line bg-surface py-2 pl-9 pr-9 text-[13px] outline-none placeholder:text-ink-faint focus:border-accent focus:ring-2 focus:ring-accent/15"
      />

      <span className="absolute right-2.5 top-1/2 -translate-y-1/2">
        {isPending ? (
          <Loader2 size={14} className="animate-spin text-ink-faint" aria-label="Searching" />
        ) : value ? (
          <button
            type="button"
            onClick={clear}
            aria-label="Clear search"
            className="rounded p-0.5 text-ink-faint transition hover:text-ink"
          >
            <X size={14} />
          </button>
        ) : null}
      </span>

      <span className="sr-only" role="status">
        {isPending ? "Searching documents" : ""}
      </span>
    </div>
  );
}
