import PlayerShell from "@/components/PlayerShell";
import { requirePlayer } from "@/lib/current-player";
import ProfileForm from "./ProfileForm";
import { getI18n } from "@/lib/lang";

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ complete?: string }> }) {
  const { complete } = await searchParams;
  const { user, player } = await requirePlayer();
  const { lang, t } = await getI18n();
  const tx = t.profile;
  return (
    <PlayerShell>
      <div className="eyebrow">{tx.eyebrow}</div>
      <h1>{tx.title}</h1>
      <p className="muted">{tx.desc}</p>
      <section className="card wide">
        {complete && <div className="notice yellow">{tx.completeBeforeRegister}</div>}
        <div className="notice">{tx.lineConnected}</div>
        <ProfileForm player={player} fallbackEmail={user.email ?? null} lang={lang} />
      </section>
    </PlayerShell>
  );
}
