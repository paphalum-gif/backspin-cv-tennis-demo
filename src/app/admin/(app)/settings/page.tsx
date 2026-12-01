import { requireAdmin } from "@/lib/admin/server";
import { NO_TOURNAMENT_IMAGE_KEY, SITE_ASSET_BUCKET, DEFAULT_NO_TOURNAMENT_IMAGE } from "@/lib/site-settings";
import SiteAssetForm from "./SiteAssetForm";

export default async function AdminSettingsPage() {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase
    .from("site_settings")
    .select("value")
    .eq("key", NO_TOURNAMENT_IMAGE_KEY)
    .maybeSingle();

  if (error) throw error;

  let imageUrl = DEFAULT_NO_TOURNAMENT_IMAGE;
  if (data?.value) {
    const signed = await supabase.storage.from(SITE_ASSET_BUCKET).createSignedUrl(String(data.value), 3600);
    if (!signed.error && signed.data?.signedUrl) imageUrl = signed.data.signedUrl;
  }

  return (
    <>
      <div className="top">
        <div>
          <h1>Site Settings</h1>
          <div className="muted">Manage player-facing site content without changing code or deploying.</div>
        </div>
      </div>
      <SiteAssetForm currentPath={data?.value ? String(data.value) : null} currentUrl={imageUrl} />
    </>
  );
}
