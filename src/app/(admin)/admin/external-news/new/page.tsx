import type { Metadata } from "next";
import Link from "next/link";
import { ExternalNewsForm } from "@/components/admin/ExternalNewsForm";
import { requireAdmin } from "@/lib/dal/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "New news link · Admin",
  robots: { index: false, follow: false },
};

export default async function NewExternalNewsPage() {
  await requireAdmin();

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <Link
          href="/admin/external-news"
          className="focus-ring text-sm text-on-surface-variant transition-colors hover:text-accent-soft"
        >
          ← News
        </Link>
        <h1 className="h3 text-on-surface">New news link</h1>
      </header>
      <ExternalNewsForm />
    </div>
  );
}
