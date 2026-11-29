import Link from "next/link";
import { redirect } from "next/navigation";
import PlayerShell from "@/components/PlayerShell";
import LinkPending from "@/components/LinkPending";
import { requirePlayer } from "@/lib/current-player";
import { hasSavedProfile } from "@/lib/players";
import { getI18n } from "@/lib/lang";

/** Profile result: the level Backspin will use, and how it was decided. */
export default async function LevelResultPage() {
  const { player } = await requirePlayer();
  if (!hasSavedProfile(player)) redirect("/profile");
  if (player.level === null || player.level === undefined) redirect("/profile/level");
  const { t } = await getI18n();
  const tx = t.profile;
  const how =
    player.level_method === "SELF" ? tx.resultFromSelf : player.level_method === "ADMIN" ? tx.resultFromAdmin : tx.resultFromSkills;

  return (
    <PlayerShell>
      <div className="eyebrow">{tx.resultEyebrow}</div>
      <h1>{tx.resultTitle}</h1>
      <p className="muted">{tx.resultDesc}</p>
      <section className="card wide center">
        <div className="level-result">{Number(player.level).toFixed(1)}</div>
        <p className="muted">{how}</p>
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
      </section>
    </PlayerShell>
  );
}
