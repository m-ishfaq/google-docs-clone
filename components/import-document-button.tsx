"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Upload } from "lucide-react";

const MAX_MB = 5;

export function ImportDocumentButton({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File) {
    setError(null);

    if (file.size > MAX_MB * 1024 * 1024) {
      setError(`Files must be ${MAX_MB} MB or smaller.`);
      return;
    }

    setPending(true);
    try {
      const form = new FormData();
      form.append("file", file);

      const response = await fetch("/api/import", { method: "POST", body: form });
      const data = (await response.json().catch(() => ({}))) as {
        document?: { id: string };
        error?: string;
      };

      if (!response.ok || !data.document) {
        setError(data.error ?? "Import failed.");
        return;
      }

      router.push(`/docs/${data.document.id}`);
    } catch {
      setError("Network error while uploading.");
    } finally {
      setPending(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className={compact ? "flex flex-col gap-1" : "flex flex-col items-end gap-1.5"}>
      <input
        ref={inputRef}
        type="file"
        accept=".txt,.md,.docx"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void upload(file);
        }}
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={pending}
        className={`btn btn-ghost ${compact ? "w-full py-2 text-[12.5px]" : ""}`}
      >
        {pending ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
        Import file
      </button>
      <p className={`text-[11px] text-ink-faint ${compact ? "text-center" : "text-right"}`}>
        .txt, .md, .docx · up to {MAX_MB} MB
      </p>
      {error ? (
        <p
          role="alert"
          className={`max-w-[260px] text-[12px] text-danger ${compact ? "text-center" : "text-right"}`}
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
