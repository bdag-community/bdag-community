import "server-only";

import { unstable_cache } from "next/cache";
import { isExternalNewsCoverPath, normalizeExternalNewsUrl } from "@/lib/external-news-input";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { getPublicSupabase } from "@/lib/supabase/public";

export type ExternalNewsItem = {
  id: string;
  title: string;
  article_url: string;
  summary: string | null;
  cover_path: string | null;
  cover_alt: string | null;
  is_published: boolean;
  published_at: string | null;
};

export const EXTERNAL_NEWS_FIELDS = "id,title,article_url,summary,cover_path,cover_alt,is_published,published_at";
export const EXTERNAL_NEWS_CACHE_TAG = "published-external-news";

const getCachedPublishedExternalNews = unstable_cache(async (): Promise<ExternalNewsItem[]> => {
  const { data, error } = await getPublicSupabase()
    .from("external_news")
    .select(EXTERNAL_NEWS_FIELDS)
    .eq("is_published", true)
    .order("published_at", { ascending: false })
    .order("id", { ascending: false });
  if (error) throw error;

  return (data ?? []).flatMap((item) => {
    const url = normalizeExternalNewsUrl(item.article_url);
    if (!url) return [];
    const coverPath = item.cover_path && isExternalNewsCoverPath(item.cover_path) ? item.cover_path : null;
    return [{ ...item, article_url: url, cover_path: coverPath, cover_alt: coverPath ? item.cover_alt : null }];
  });
}, [EXTERNAL_NEWS_CACHE_TAG], { tags: [EXTERNAL_NEWS_CACHE_TAG], revalidate: 600 });

export async function getPublishedExternalNews(): Promise<ExternalNewsItem[] | null> {
  if (!hasSupabaseEnv()) return [];
  try {
    return await getCachedPublishedExternalNews();
  } catch {
    return null;
  }
}
