import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FileText, FolderOpen, Home, Users } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { listDocumentsForUser, type DocumentSummary } from "@/lib/repository";
import { DocumentRow } from "@/components/document-row";
import { DocumentSearch } from "@/components/document-search";
import { ImportDocumentButton } from "@/components/import-document-button";
import { NewDocumentButton } from "@/components/new-document-button";
import { ProfileMenu } from "@/components/profile-menu";

export const metadata = { title: "Documents · Ajaia Docs" };

type View = "home" | "mine" | "shared";

function buildHref(view: View, search: string): string {
  const params = new URLSearchParams();
  if (view !== "home") params.set("view", view);
  if (search) params.set("q", search);
  const query = params.toString();
  return query ? `/docs?${query}` : "/docs";
}

function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-dashed border-line-strong bg-[#faf7f1] px-5 py-12 text-center">
      <span className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-[#f0eadd] text-ink-soft">
        <FolderOpen size={18} />
      </span>
      <p className="text-[14px] font-medium">{title}</p>
      <p className="mx-auto mt-1 max-w-sm text-[12.5px] leading-relaxed text-ink-faint">{body}</p>
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  );
}

function DocumentList({ documents }: { documents: DocumentSummary[] }) {
  return (
    <div className="space-y-2">
      {documents.map((document) => (
        <DocumentRow key={document.id} doc={document} />
      ))}
    </div>
  );
}

export default async function DocumentsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; q?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const params = await searchParams;
  const search = (params.q ?? "").trim();
  const view: View = params.view === "mine" || params.view === "shared" ? params.view : "home";

  const [allDocuments, documents] = await Promise.all([
    listDocumentsForUser(user.id),
    listDocumentsForUser(user.id, { search }),
  ]);

  const ownedCount = allDocuments.filter((document) => document.role === "owner").length;
  const sharedCount = allDocuments.length - ownedCount;

  const owned = documents.filter((document) => document.role === "owner");
  const shared = documents.filter((document) => document.role !== "owner");
  const recent = documents.slice(0, 8);

  const firstName = user.name.split(" ")[0];
  const heading = search
    ? `Results for “${search}”`
    : view === "mine"
      ? "My documents"
      : view === "shared"
        ? "Shared with me"
        : `Welcome back, ${firstName}`;

  const navItems: { key: View; label: string; href: string; icon: typeof Home; count: number }[] = [
    { key: "home", label: "Home", href: buildHref("home", search), icon: Home, count: allDocuments.length },
    { key: "mine", label: "My documents", href: buildHref("mine", search), icon: FileText, count: ownedCount },
    { key: "shared", label: "Shared with me", href: buildHref("shared", search), icon: Users, count: sharedCount },
  ];

  return (
    <div className="min-h-screen lg:flex">
      <aside className="hidden w-[248px] shrink-0 flex-col border-r border-line bg-[#f3efe7]/50 px-3 py-5 lg:sticky lg:top-0 lg:flex lg:h-screen">
        <Link href="/docs" className="px-2 pb-6">
          <span className="font-display text-[16px] tracking-[0.14em] uppercase">Ajaia</span>
          <span className="ml-2 text-[11.5px] tracking-normal text-ink-faint">Docs</span>
        </Link>

        <nav className="space-y-0.5">
          {navItems.map((item) => {
            const active = item.key === view && !search;
            return (
              <Link
                key={item.key}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] transition ${
                  active
                    ? "bg-surface font-medium text-ink shadow-[0_1px_2px_rgba(25,24,22,0.06)]"
                    : "text-ink-soft hover:bg-[#ece6da]"
                }`}
              >
                <item.icon size={15} className={active ? "text-accent" : "text-ink-faint"} />
                <span className="flex-1">{item.label}</span>
                <span className="text-[11px] text-ink-faint">{item.count}</span>
              </Link>
            );
          })}
        </nav>

        <div className="mt-6 space-y-2 px-1">
          <NewDocumentButton full />
          <ImportDocumentButton compact />
        </div>

        <div className="mt-auto border-t border-line pt-3">
          <ProfileMenu currentUser={user} align="up" />
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="flex h-14 items-center justify-between border-b border-line px-4 lg:hidden">
          <Link href="/docs" className="font-display text-[15px] tracking-[0.12em] uppercase">
            Ajaia <span className="text-[11px] tracking-normal text-ink-faint">Docs</span>
          </Link>
          <ProfileMenu compact currentUser={user} />
        </header>

        <nav className="flex gap-1.5 overflow-x-auto border-b border-line px-4 py-2 lg:hidden">
          {navItems.map((item) => {
            const active = item.key === view && !search;
            return (
              <Link
                key={item.key}
                href={item.href}
                className={`whitespace-nowrap rounded-full border px-3 py-1.5 text-[12px] transition ${
                  active
                    ? "border-accent/25 bg-accent-soft font-medium text-accent"
                    : "border-line bg-surface text-ink-soft"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <main className="mx-auto w-full max-w-[1040px] px-5 py-8 lg:py-10">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="font-display text-[2rem] leading-tight tracking-tight">{heading}</h1>
              <p className="mt-1.5 text-[13px] text-ink-soft">
                {search
                  ? `${documents.length} ${documents.length === 1 ? "match" : "matches"} across your documents`
                  : view === "home"
                    ? `${ownedCount} owned · ${sharedCount} shared with you`
                    : view === "mine"
                      ? "Documents you own. Share them from inside the editor."
                      : "Documents other people own and have shared with you."}
              </p>
            </div>

            <div className="flex items-start gap-2.5 lg:hidden">
              <ImportDocumentButton />
              <NewDocumentButton />
            </div>
          </div>

          <Suspense
            fallback={
              <div className="mt-6 h-9 max-w-md animate-pulse rounded-lg border border-line bg-[#f4efe6]" />
            }
          >
            <DocumentSearch initialQuery={search} view={view} />
          </Suspense>

          <div className="mt-8">
            {documents.length === 0 ? (
              <EmptyState
                title={search ? "No documents match that search" : "No documents yet"}
                body={
                  search
                    ? "Try a different title, or clear the search to see everything you can access."
                    : "Create a blank document or import a .txt, .md or .docx file to get started."
                }
                action={search ? null : <NewDocumentButton size="large" />}
              />
            ) : search ? (
              <section>
                <div className="mb-3 flex items-baseline gap-2">
                  <h2 className="text-[12.5px] font-semibold tracking-[0.08em] uppercase text-ink-soft">
                    Search results
                  </h2>
                  <span className="text-[12px] text-ink-faint">{documents.length}</span>
                </div>
                <DocumentList documents={documents} />
              </section>
            ) : view === "home" ? (
              <section>
                <div className="mb-3 flex items-baseline gap-2">
                  <h2 className="text-[12.5px] font-semibold tracking-[0.08em] uppercase text-ink-soft">
                    Recent documents
                  </h2>
                  <span className="text-[12px] text-ink-faint">just updated</span>
                </div>
                <DocumentList documents={recent} />
              </section>
            ) : view === "mine" ? (
              <DocumentList documents={owned} />
            ) : (
              <DocumentList documents={shared} />
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
