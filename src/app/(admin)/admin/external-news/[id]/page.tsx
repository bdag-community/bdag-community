import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ExternalNewsForm } from "@/components/admin/ExternalNewsForm";
import { getExternalNewsAdminItem } from "@/lib/dal/external-news";
import { requireAdmin } from "@/lib/dal/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Edit news link · Admin",
  robots: { index: false, follow: false },
};

export default async function EditExternalNewsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();

  const item = await getExternalNewsAdminItem(id);
  if (!item) notFound();

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <Link
          href="/admin/external-news"
          className="focus-ring text-sm text-on-surface-variant transition-colors hover:text-accent-soft"
        >
          ← News
        </Link>
        <h1 className="h3 text-on-surface">Edit news link</h1>
      </header>
      <ExternalNewsForm item={item} />
    </div>
  );
}
