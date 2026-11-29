import PlayerShell from "@/components/PlayerShell";
import { redirect } from "next/navigation";
import { requirePlayer } from "@/lib/current-player";
import { hasSavedProfile } from "@/lib/players";
import SkillForm from "./SkillForm";
import { getI18n } from "@/lib/lang";

export default async function SkillPage() {
  const { player } = await requirePlayer();
  if (!hasSavedProfile(player)) redirect("/profile");
  const { lang, t } = await getI18n();
  const tx = t.profile;
  return (
    <PlayerShell>
      <div className="eyebrow">{tx.skillEyebrow}</div>
      <h1>{tx.skillTitle}</h1>
      <p className="muted">{tx.skillDesc}</p>
      <section className="card wide">
        <SkillForm
          playerId={player.player_id}
          saved={(player.skill_profile as Record<string, string> | null) ?? {}}
          levelMethod={player.level_method}
          lang={lang}
        />
      </section>
    </PlayerShell>
  );
}
