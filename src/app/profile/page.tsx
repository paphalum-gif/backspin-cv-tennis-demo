import PlayerShell from "@/components/PlayerShell";
import { requirePlayer } from "@/lib/current-player";
import ProfileForm from "./ProfileForm";
import { getI18n } from "@/lib/lang";
import { REQUIRED_PROFILE_FIELDS, type RequiredProfileField } from "@/lib/players";
import { getCachedSignedUrl } from "@/lib/storage-signed-url-cache";

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ missing?: string }> }) {
  const { missing } = await searchParams;
  const { user, player, supabase } = await requirePlayer();
  const uploadedPhotoUrl = player.profile_photo_path
    ? await getCachedSignedUrl(supabase, "profile-photos", String(player.profile_photo_path), 3600, `player:${player.player_id}`)
    : null;
  const photoUrl = uploadedPhotoUrl || (typeof player.line_profile_photo_url === "string" ? player.line_profile_photo_url : null);
  const { lang, t } = await getI18n();
  const tx = t.profile;
  const labels: Record<RequiredProfileField, string> = {
    phone: tx.phone,
    date_of_birth: tx.dob,
    gender: tx.gender,
    line_id: tx.lineId,
    emergency_contact_name: tx.emergencyName,
    emergency_contact_phone: tx.emergencyPhone,
  };
  const missingLabels = (missing ?? "")
    .split(",")
    .filter((f): f is RequiredProfileField => (REQUIRED_PROFILE_FIELDS as readonly string[]).includes(f))
    .map((f) => labels[f].replace(/\s*\*$/, ""));
  return (
    <PlayerShell>
      <div className="eyebrow">{tx.eyebrow}</div>
      <h1>{tx.title}</h1>
      <p className="muted">{tx.desc}</p>
      <section className="card wide">
        {missing !== undefined && (
          <div className="notice yellow">
            {tx.completeBeforeRegister}
            {missingLabels.length > 0 && <> {tx.missingFields} {missingLabels.join(", ")}</>}
          </div>
        )}
        <div className="notice">{tx.lineConnected}</div>
        <ProfileForm player={player} fallbackEmail={user.email ?? null} photoUrl={photoUrl} lang={lang} />
      </section>
    </PlayerShell>
  );
}
