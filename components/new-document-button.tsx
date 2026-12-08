"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus } from "lucide-react";

export function NewDocumentButton({
  size = "default",
  full = false,
}: {
  size?: "default" | "large";
  full?: boolean;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function create() {
    setPending(true);
    setError(null);

    try {
      const response = await fetch("/api/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = (await response.json().catch(() => ({}))) as {
        document?: { id: string };
        error?: string;
      };

      if (!response.ok || !data.document) {
        setError(data.error ?? "Could not create a document.");
        setPending(false);
        return;
      }

      router.push(`/docs/${data.document.id}`);
    } catch {
      setError("Network error. Please try again.");
      setPending(false);
    }
  }

  return (
    <div className={full ? "flex flex-col gap-1" : "flex flex-col items-end gap-1.5"}>
      <button
        type="button"
        onClick={create}
        disabled={pending}
        className={`btn btn-primary ${full ? "w-full" : ""} ${size === "large" ? "px-4 py-2.5" : ""} ${full ? "py-2 text-[12.5px]" : ""}`}
      >
        {pending ? <Loader2 size={15} className="animate-spin" /> : <Plus size={16} />}
        New document
      </button>
      {error ? (
        <p role="alert" className="text-[12px] text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
