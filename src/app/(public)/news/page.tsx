import type { Metadata } from "next";
import Image from "next/image";
import { ArrowUpRight, Newspaper } from "lucide-react";
import { PageHero } from "@/components/site/PageHero";
import { PressArt } from "@/components/site/PageHeroArt";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Section } from "@/components/ui/Section";
import { EXTERNAL_NEWS_PAGE as copy } from "@/lib/content/site";
import { getPublishedExternalNews } from "@/lib/external-news";
import { externalNewsCoverUrl } from "@/lib/external-news-input";

export const metadata: Metadata = {
  title: copy.title,
  description: copy.description,
};

export const revalidate = 600;

export default async function NewsPage() {
  const posts = await getPublishedExternalNews();

  return (
    <>
      <Section as="section" aria-labelledby="news-title">
        <PageHero
          titleId="news-title"
          title={copy.title}
          subtitle={copy.subtitle}
          intro={copy.intro}
          art={<PressArt />}
          label="press"
        />
      </Section>

      <Section as="section" aria-label="External news coverage">
        {posts === null ? (
          <Card className="p-6 sm:p-8">
            <p className="body">{copy.unavailable}</p>
          </Card>
        ) : posts.length === 0 ? (
          <Card className="flex max-w-2xl flex-col items-start gap-4 p-6 sm:p-8">
            <span className="grid size-12 place-items-center rounded-full border border-border-strong bg-elevated text-accent-soft">
              <Newspaper className="size-6" aria-hidden />
            </span>
            <div>
              <h2 className="h4">{copy.emptyTitle}</h2>
              <p className="body mt-2">{copy.emptyBody}</p>
            </div>
            <Button href="/articles" variant="ghost">
              Read community articles
            </Button>
          </Card>
        ) : (
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {posts.map((post) => (
              <li key={post.id}>
                <a
                  href={post.article_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="focus-ring group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-container transition-colors hover:border-accent-soft"
                >
                  <div className="relative aspect-video overflow-hidden bg-elevated">
                    {post.cover_path ? (
                      <Image
                        src={externalNewsCoverUrl(post.cover_path)}
                        alt={post.cover_alt ?? ""}
                        className="object-cover"
                        unoptimized
                        fill
                      />
                    ) : (
                      <div className="absolute inset-0 grid place-items-center bg-gradient-to-br from-accent/20 to-container">
                        <Newspaper className="size-10 text-accent-soft" aria-hidden />
                      </div>
                    )}
                  </div>
                  <div className="p-5 sm:p-6">
                    <p className="mb-2 break-all text-sm text-on-surface-variant">
                      {new URL(post.article_url).hostname.replace(/^www\./, "")}
                    </p>
                    <h2 className="h4 flex items-start gap-3 break-words">
                      <span className="min-w-0 flex-1">{post.title}</span>
                      <ArrowUpRight className="mt-1 size-5 shrink-0 text-accent-soft" aria-hidden />
                      <span className="sr-only"> (opens in a new tab)</span>
                    </h2>
                    {post.summary ? <p className="body mt-3 break-words">{post.summary}</p> : null}
                  </div>
                </a>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  );
}
