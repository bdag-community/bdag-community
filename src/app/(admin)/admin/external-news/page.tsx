import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { listExternalNewsAdminItems } from "@/lib/dal/external-news";
import { requireAdmin } from "@/lib/dal/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "News · Admin",
  robots: { index: false, follow: false },
};

const date = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

export default async function ExternalNewsAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  await requireAdmin();
  const [items, { saved }] = await Promise.all([
    listExternalNewsAdminItems(),
    searchParams,
  ]);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h1 className="h3 text-on-surface">News</h1>
          <p className="text-sm text-on-surface-variant">
            Manage external stories for the public News page.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button href="/news" variant="ghost">View public News</Button>
          <Button href="/admin/external-news/new">New news link</Button>
        </div>
      </header>

      {saved === "1" && (
        <p role="status" className="text-sm text-success">News link saved.</p>
      )}

      {items.length === 0 ? (
        <Card>
          <p className="text-sm text-on-surface-variant">No news links yet.</p>
        </Card>
      ) : (
        <Card className="max-w-3xl divide-y divide-border/60 p-0">
          {items.map((item) => (
            <Link
              key={item.id}
              href={`/admin/external-news/${item.id}`}
              className="focus-ring block rounded-2xl p-4 transition-colors hover:bg-accent/5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="min-w-0 break-words text-sm font-medium text-on-surface">
                  {item.title}
                </span>
                {item.is_published ? (
                  <Chip>Published</Chip>
                ) : (
                  <Chip className="border-border bg-transparent text-on-surface-variant">
                    Draft
                  </Chip>
                )}
              </div>
              <p className="mt-1 break-all font-mono text-xs text-on-surface-variant">
                {item.article_url}
              </p>
              {item.is_published && item.published_at && (
                <time dateTime={item.published_at} className="mt-1 block text-xs text-on-surface-variant">
                  {date.format(new Date(item.published_at))} UTC
                </time>
              )}
            </Link>
          ))}
        </Card>
      )}
    </div>
  );
}
