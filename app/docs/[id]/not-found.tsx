import Link from "next/link";
import { ArrowLeft, FileQuestion } from "lucide-react";

export default function DocumentNotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <div className="max-w-md text-center">
        <span className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-full bg-[#f3eee5] text-ink-soft">
          <FileQuestion size={22} />
        </span>
        <h1 className="font-display text-[1.7rem] leading-tight">Document not available</h1>
        <p className="mt-2 text-[13.5px] leading-relaxed text-ink-soft">
          It may have been deleted, or your account does not have access to it. If a teammate shared
          it with you, ask them to invite the email you are signed in with.
        </p>
        <Link href="/docs" className="btn btn-primary mt-6">
          <ArrowLeft size={15} /> Back to documents
        </Link>
      </div>
    </main>
  );
}
