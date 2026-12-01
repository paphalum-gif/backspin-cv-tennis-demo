import type { SupabaseClient } from "@supabase/supabase-js";

export const NO_TOURNAMENT_IMAGE_KEY = "no_tournament_image_path";
export const DEFAULT_NO_TOURNAMENT_IMAGE = "/no-tournament.svg";
export const SITE_ASSET_BUCKET = "site-assets";

export async function getNoTournamentImageUrl(db: SupabaseClient) {
  const { data, error } = await db
    .from("site_settings")
    .select("value")
    .eq("key", NO_TOURNAMENT_IMAGE_KEY)
    .maybeSingle();

  if (error || !data?.value) return DEFAULT_NO_TOURNAMENT_IMAGE;

  const { data: signed, error: signedError } = await db
    .storage
    .from(SITE_ASSET_BUCKET)
    .createSignedUrl(String(data.value), 3600);

  return signedError || !signed?.signedUrl ? DEFAULT_NO_TOURNAMENT_IMAGE : signed.signedUrl;
}
