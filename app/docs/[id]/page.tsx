import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { getDocumentForUser } from "@/lib/repository";
import { DocumentEditor } from "@/components/document-editor";

export const metadata = { title: "Document · Ajaia Docs" };

export default async function DocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const { id } = await params;
  const document = await getDocumentForUser(id, user.id);
  if (!document) notFound();

  return <DocumentEditor initialDocument={document} currentUser={user} />;
}
