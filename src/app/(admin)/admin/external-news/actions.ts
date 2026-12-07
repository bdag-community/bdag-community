"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import sharp from "sharp";
import { z } from "zod";
import { requireAdmin } from "@/lib/dal/session";
import { getExternalNewsAdminItem } from "@/lib/dal/external-news";
import { EXTERNAL_NEWS_CACHE_TAG } from "@/lib/external-news";
import {
  EXTERNAL_NEWS_COVER_BUCKET,
  EXTERNAL_NEWS_COVER_MAX_BYTES,
  normalizeExternalNewsUrl,
} from "@/lib/external-news-input";
import { getServerSupabase } from "@/lib/supabase/server";

export type NewsActionState = { ok: false; error: string } | null;

const newsSchema = z.object({
  title: z.string().trim().min(1, "Enter a title.").max(200, "Use 200 characters or fewer for the title."),
  summary: z.string().trim().max(1200, "Use 1,200 characters or fewer for the summary."),
  cover_alt: z.string().trim().max(300, "Use 300 characters or fewer for the cover description."),
});
const imageFormats = new Map([
  ["image/jpeg", "jpeg"], ["image/png", "png"], ["image/webp", "webp"],
]);
const saveError = "The news link could not be saved. Please try again.";
const coverError = "Use a static JPEG, PNG or WebP image no larger than 750 KiB.";

async function normalizeCover(file: File): Promise<Buffer | null> {
  const format = imageFormats.get(file.type);
  if (!format || file.size > EXTERNAL_NEWS_COVER_MAX_BYTES) return null;
  try {
    const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 16_000_000 });
    const metadata = await image.metadata();
    if (metadata.format !== format || (metadata.pages ?? 1) !== 1) return null;
    const cover = await image.autoOrient()
      .resize({ width: 1280, height: 960, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 76 })
      .toBuffer();
    return cover.length <= EXTERNAL_NEWS_COVER_MAX_BYTES ? cover : null;
  } catch {
    return null;
  }
}

async function saveExternalNews(id: string | null, formData: FormData): Promise<NewsActionState> {
  await requireAdmin();
  if (!(formData instanceof FormData)) return { ok: false, error: saveError };

  const fields = newsSchema.safeParse({
    title: formData.get("title"),
    summary: formData.get("summary") ?? "",
    cover_alt: formData.get("cover_alt") ?? "",
  });
  if (!fields.success) return { ok: false, error: fields.error.issues[0]?.message ?? saveError };
  const inputUrl = formData.get("article_url");
  const articleUrl = typeof inputUrl === "string" ? normalizeExternalNewsUrl(inputUrl) : null;
  if (!articleUrl) return { ok: false, error: "Enter a complete HTTP or HTTPS article URL without credentials." };
  const publication = formData.get("is_published");
  if (publication !== "off" && publication !== "on") return { ok: false, error: saveError };
  const isPublished = publication === "on";

  const uploaded = formData.get("cover");
  if (uploaded !== null && !(uploaded instanceof File)) return { ok: false, error: coverError };
  const file = uploaded instanceof File && uploaded.size > 0 ? uploaded : null;
  const cover = file ? await normalizeCover(file) : null;
  if (file && !cover) return { ok: false, error: coverError };

  try {
    const supabase = await getServerSupabase();
    const existing = id === null ? null : await getExternalNewsAdminItem(id);
    if (id !== null && !existing) return { ok: false, error: "This news link no longer exists." };

    const coverAlt = fields.data.cover_alt;
    if ((cover || existing?.cover_path) && !coverAlt) {
      return { ok: false, error: "Describe the cover image for readers who cannot see it." };
    }

    const bucket = supabase.storage.from(EXTERNAL_NEWS_COVER_BUCKET);
    const newCoverPath = cover ? `${randomUUID()}.webp` : null;
    const discard = async (path: string | null) => {
      if (!path) return;
      // Storage RLS rejects removal while a news item still references the file.
      // That also protects a save that committed but lost its response.
      try {
        await bucket.remove([path]);
      } catch {
        // An unused object that cannot be removed remains private.
      }
    };

    try {
      if (cover && newCoverPath) {
        const { error } = await bucket.upload(newCoverPath, cover, {
          contentType: "image/webp", cacheControl: "0", upsert: false,
        });
        if (error) {
          await discard(newCoverPath);
          return { ok: false, error: "The cover could not be uploaded. Please try again." };
        }
      }

      const coverPath = newCoverPath ?? existing?.cover_path ?? null;
      const row = {
        title: fields.data.title,
        article_url: articleUrl,
        summary: fields.data.summary || null,
        cover_path: coverPath,
        cover_alt: coverPath ? coverAlt : null,
        is_published: isPublished,
        published_at: isPublished ? existing?.published_at ?? new Date().toISOString() : null,
      };
      const table = supabase.from("external_news");
      const { data, error } = existing ? await table.update(row)
        .eq("id", existing.id).eq("updated_at", existing.updated_at).select("id").maybeSingle()
        : await table.insert(row).select("id").single();
      if (error || !data) {
        await discard(newCoverPath);
        return { ok: false, error: error?.code === "23505" ? "A news item already uses this URL." : saveError };
      }
    } catch {
      await discard(newCoverPath);
      return { ok: false, error: saveError };
    }

    if (newCoverPath) await discard(existing?.cover_path ?? null);
  } catch {
    return { ok: false, error: saveError };
  }

  updateTag(EXTERNAL_NEWS_CACHE_TAG);
  revalidatePath("/news");
  revalidatePath("/admin/external-news");
  redirect("/admin/external-news?saved=1");
}

export async function createExternalNewsAction(_previous: NewsActionState, formData: FormData): Promise<NewsActionState> {
  return saveExternalNews(null, formData);
}

export async function updateExternalNewsAction(id: string, _previous: NewsActionState, formData: FormData): Promise<NewsActionState> {
  return saveExternalNews(id, formData);
}
