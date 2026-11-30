import Link from "next/link";
import { redirect } from "next/navigation";
import PlayerShell from "@/components/PlayerShell";
import LinkPending from "@/components/LinkPending";
import { requirePlayer } from "@/lib/current-player";
import { hasSavedProfile } from "@/lib/players";
import { getI18n } from "@/lib/lang";

/** Profile result: the level Backspin will use, and how it was decided. */
export default async function LevelResultPage() {
  const { player, supabase } = await requirePlayer();
  if (!hasSavedProfile(player)) redirect("/profile");
  if (player.level === null || player.level === undefined) redirect("/profile/level");
  const { t } = await getI18n();
  const tx = t.profile;
  const uploadedPhotoUrl = player.profile_photo_path
    ? (await supabase.storage.from("profile-photos").createSignedUrl(String(player.profile_photo_path), 3600)).data?.signedUrl ?? null
    : null;
  const photoUrl = uploadedPhotoUrl || (typeof player.line_profile_photo_url === "string" ? player.line_profile_photo_url : null);
  const how =
    player.level_method === "SELF" ? tx.resultFromSelf : player.level_method === "ADMIN" ? tx.resultFromAdmin : tx.resultFromSkills;

  return (
    <PlayerShell>
      <div className="eyebrow">{tx.resultEyebrow}</div>
      <h1>{tx.resultTitle}</h1>
      <p className="muted">{tx.resultDesc}</p>
      <section className="card wide center level-result-card">
        {photoUrl && (
          <div className="level-result-photo-wrap">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="level-result-photo" src={photoUrl} alt={tx.resultTitle} />
            <div className="level-result-overlay">
              <div className="small">{tx.resultRankLabel}</div>
              <div className="level-result">{Number(player.level).toFixed(1)}</div>
            </div>
          </div>
        )}
        <div className="level-result-body">
          {!photoUrl && (
            <>
              <div className="level-result">{Number(player.level).toFixed(1)}</div>
              <div className="small muted">{tx.resultRankLabel}</div>
            </>
          )}
          <p className="muted">{how}</p>
          <div className="level-result-disclaimer">
            <p>{tx.resultDisclaimer1}</p>
            <p>{tx.resultDisclaimer2}</p>
          </div>
          <div className="actions">
          <Link className="btn secondary" href="/profile/level">
            <LinkPending />
            {t.common.back}
          </Link>
          <Link className="btn" href="/">
            <LinkPending />
            {tx.resultSubmit}
          </Link>
          </div>
        </div>
      </section>
    </PlayerShell>
  );
}
