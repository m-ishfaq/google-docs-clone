import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "@/lib/demo";
import { LoginForm } from "@/components/login-form";

export const metadata = { title: "Sign in · Ajaia Docs" };

export default async function LoginPage() {
  const user = await getSessionUser();
  if (user) redirect("/docs");

  return (
    <main className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <section className="relative hidden flex-col justify-between overflow-hidden bg-[#14251f] p-12 text-[#f3efe6] lg:flex">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.18]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 15%, #7fb79c 0, transparent 42%), radial-gradient(circle at 80% 70%, #b9a06b 0, transparent 45%)",
          }}
        />
        <div className="relative">
          <span className="font-display text-lg tracking-[0.14em] uppercase">Ajaia Docs</span>
        </div>

        <div className="relative max-w-md">
          <h1 className="font-display text-[2.9rem] leading-[1.1] tracking-tight">
            A quiet place for shared work.
          </h1>
          <p className="mt-5 text-[15px] leading-relaxed text-[#c8d2ca]">
            Write, format and share documents with your team. Everything autosaves, imports keep
            their structure, and access is explicit about who can edit.
          </p>

          <ul className="mt-8 space-y-2.5 text-[14px] text-[#d5ddd3]">
            {[
              "Rich-text editing with headings, lists and emphasis",
              "Import .txt, .md and .docx files as editable documents",
              "Per-person sharing with editor and viewer roles",
            ].map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <span className="mt-[7px] block h-1 w-1 shrink-0 rounded-full bg-[#8fbfa5]" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-[12px] text-[#8fa095]">
          Portfolio exercise build · Not affiliated with Google
        </p>
      </section>

      <section className="flex items-center justify-center px-6 py-12 sm:px-10">
        <div className="w-full max-w-[380px]">
          <div className="mb-8 lg:hidden">
            <span className="font-display text-lg tracking-[0.12em] uppercase">Ajaia Docs</span>
          </div>

          <h2 className="font-display text-[2rem] leading-tight">Sign in</h2>
          <p className="mt-1.5 text-sm text-ink-soft">
            Use a demo account below, or enter credentials manually.
          </p>

          <LoginForm demoAccounts={DEMO_ACCOUNTS} demoPassword={DEMO_PASSWORD} />
        </div>
      </section>
    </main>
  );
}
