import PlayerShell from "@/components/PlayerShell";
import { redirect } from "next/navigation";
import { requirePlayer } from "@/lib/current-player";
import { hasSavedProfile } from "@/lib/players";
import { getI18n } from "@/lib/lang";
import LevelForm from "./LevelForm";
import { suggestedLevel } from "@/lib/profile-options";

/** Profile step 3: the player's own assessment of their playing level, with optional evidence. */
export default async function LevelPage() {
  const { player } = await requirePlayer();
  if (!hasSavedProfile(player)) redirect("/profile");
  const { lang, t } = await getI18n();
  const tx = t.profile;
  return (
    <PlayerShell>
      <div className="eyebrow">{tx.levelEyebrow}</div>
      <h1>{tx.levelTitle}</h1>
      <p className="muted">{tx.levelDesc}</p>
      <section className="card wide">
        <LevelForm
          playerId={player.player_id}
          answered={Boolean(player.self_level_answered_at)}
          selfLevel={player.self_level === null ? null : Number(player.self_level)}
          hasEvidence={Boolean(player.level_evidence_path)}
          suggested={suggestedLevel((player.skill_profile as Record<string, string> | null) ?? {})}
          levelMethod={player.level_method}
          lang={lang}
        />
      </section>
    </PlayerShell>
  );
}
