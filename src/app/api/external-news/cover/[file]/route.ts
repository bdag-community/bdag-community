import { getAdminSession } from "@/lib/dal/session";
import {
  EXTERNAL_NEWS_COVER_BUCKET,
  EXTERNAL_NEWS_COVER_MAX_BYTES,
  isExternalNewsCoverPath,
} from "@/lib/external-news-input";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { getPublicSupabase } from "@/lib/supabase/public";
import { getServerSupabase } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const headers = {
  "Cache-Control": "private, no-store, max-age=0",
  "Cross-Origin-Resource-Policy": "same-origin",
  "X-Content-Type-Options": "nosniff",
};

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ file: string }> },
): Promise<Response> {
  const { file } = await params;
  if (!isExternalNewsCoverPath(file) || !hasSupabaseEnv()) return new Response(null, { status: 404, headers });

  try {
    const publicReader = getPublicSupabase();
    const findPublished = () => publicReader.from("external_news").select("id")
      .eq("cover_path", file).eq("is_published", true).maybeSingle();
    const published = await findPublished();
    if (published.error) return new Response(null, { status: 503, headers });

    let supabase: typeof publicReader;
    if (published.data) {
      // Private-bucket downloads require a server credential on the hosted
      // Storage API. Scope it to this exact cover of a public News entry.
      const { getAdminSupabase } = await import("@/lib/supabase/admin");
      supabase = getAdminSupabase();
    } else {
      if (!(await getAdminSession())) return new Response(null, { status: 404, headers });
      supabase = await getServerSupabase();
      const preview = await supabase.from("external_news").select("id").eq("cover_path", file).maybeSingle();
      if (preview.error) return new Response(null, { status: 503, headers });
      if (!preview.data) return new Response(null, { status: 404, headers });
    }

    const { data, error } = await supabase.storage.from(EXTERNAL_NEWS_COVER_BUCKET)
      .download(file, {}, { cache: "no-store" });
    if (error || !data || data.type !== "image/webp" || data.size > EXTERNAL_NEWS_COVER_MAX_BYTES) {
      return new Response(null, { status: 404, headers });
    }

    // Recheck visibility after the privileged read in case the cover was
    // replaced or the entry unpublished while Storage served the bytes.
    if (published.data) {
      const current = await findPublished();
      if (current.error) return new Response(null, { status: 503, headers });
      if (current.data?.id !== published.data.id) return new Response(null, { status: 404, headers });
    }

    return new Response(data, {
      headers: { ...headers, "Content-Type": "image/webp", "Content-Length": String(data.size) },
    });
  } catch {
    return new Response(null, { status: 503, headers });
  }
}
