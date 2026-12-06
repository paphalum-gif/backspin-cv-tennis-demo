import Link from "next/link";
import { redirect } from "next/navigation";
import { requirePlayer } from "@/lib/current-player";
import { hasSavedProfile } from "@/lib/players";
import PlayerShell from "@/components/PlayerShell";
import LinkPending from "@/components/LinkPending";
import TournamentView from "@/components/TournamentView";
import { fmtDate, getTournament, isRegistrationOpen, listOpenTournaments } from "@/lib/tournaments";
import { getI18n } from "@/lib/lang";
import { getNoTournamentImageUrl } from "@/lib/site-settings";
import { getTournamentBannerUrl } from "@/lib/tournament-assets";

async function TournamentListBanner({ path, name }: { path: string | null; name: string }) {
  if (!path) return null;
  const { supabase, player } = await requirePlayer();
  const { lang, t } = await getI18n();

  if (!hasSavedProfile(player)) redirect("/profile");

  // Only show tournaments that are actually open for registration.
  // "Open" tournament status alone is not enough.
  const tournaments = await listOpenTournaments(supabase);
  const noTournamentImageUrl = tournaments.length ? null : await getNoTournamentImageUrl(supabase);

  if (tournaments.length === 1) {
    const data = await getTournament(supabase, tournaments[0].tournament_id);
    if (data) {
      return (
        <PlayerShell>
          <TournamentView supabase={supabase} player={player} tournament={data.tournament} divisions={data.divisions} />
        </PlayerShell>
      );
    }
  }

  return (
    <PlayerShell>
      <div className="eyebrow">{t.home.eyebrow}</div>
      <h1>{t.home.title}</h1>
      {tournaments.length ? (
        <div className="stack">
          {tournaments.map((x) => (
            <Link key={x.tournament_id} href={`/tournaments/${x.tournament_id}`} className="card card-link">
              <LinkPending />
              <TournamentListBanner path={x.banner_path} name={x.name} />
              <h2 style={{ margin: "0 0 6px" }}>{x.name}</h2>
              <p className="muted" style={{ margin: 0 }}>
                {fmtDate(x.start_at, lang)}–{fmtDate(x.end_at, lang)} · {x.venue || "Backspin Tennis Club"}
              </p>
              <p className="small muted">
                {isRegistrationOpen(x) ? t.home.regCloses(fmtDate(x.registration_close_at, lang)) : t.home.regNotOpen}
              </p>
            </Link>
          ))}
        </div>
      ) : (
        <div className="card wide center no-tournament-card">
          <img src={noTournamentImageUrl ?? "/no-tournament.svg"} alt={t.home.noneTitle} className="no-tournament-image" />
          <h2>{t.home.noneTitle}</h2>
          <p className="muted">{t.home.noneDesc}</p>
        </div>
      )}
    </PlayerShell>
  );
}
