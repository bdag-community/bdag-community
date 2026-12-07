import "server-only";

import { z } from "zod";
import { requireAdmin } from "@/lib/dal/session";
import { EXTERNAL_NEWS_FIELDS, type ExternalNewsItem } from "@/lib/external-news";
import { getServerSupabase } from "@/lib/supabase/server";

type ExternalNewsAdminItem = ExternalNewsItem & { updated_at: string };

export async function listExternalNewsAdminItems(): Promise<ExternalNewsItem[]> {
  await requireAdmin();
  const supabase = await getServerSupabase();
  const { data, error } = await supabase.from("external_news").select(EXTERNAL_NEWS_FIELDS)
    .order("created_at", { ascending: false });
  if (error) throw new Error("External news could not be loaded.");
  return data ?? [];
}

export async function getExternalNewsAdminItem(id: string): Promise<ExternalNewsAdminItem | null> {
  await requireAdmin();
  if (!z.string().uuid().safeParse(id).success) return null;
  const supabase = await getServerSupabase();
  const { data, error } = await supabase.from("external_news").select(`${EXTERNAL_NEWS_FIELDS},updated_at`)
    .eq("id", id).maybeSingle();
  if (error) throw new Error("This news link could not be loaded.");
  return data;
}
