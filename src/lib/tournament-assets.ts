import type { SupabaseClient } from "@supabase/supabase-js";

export const TOURNAMENT_BANNER_BUCKET = "tournament-banners";

export async function getTournamentBannerUrl(db: SupabaseClient, path: string | null | undefined) {
  if (!path) return null;
  const { data, error } = await db.storage.from(TOURNAMENT_BANNER_BUCKET).createSignedUrl(path, 3600);
  return error || !data?.signedUrl ? null : data.signedUrl;
}
