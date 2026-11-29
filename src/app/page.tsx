import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ensurePlayer, isProfileComplete, type Player } from "@/lib/players";
import PlayerShell from "@/components/PlayerShell";
import TournamentView from "@/components/TournamentView";
import { fmtDate, getTournament, isRegistrationOpen, listOpenTournaments } from "@/lib/tournaments";

export default async function Home() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  let player: Player;
  try {
    player = await ensurePlayer(supabase, user);
  } catch (e) {
    return (
      <main className="wrap">
        <section className="card narrow center">
          <h1>Signed in with LINE</h1>
          <div className="notice red">
            Authentication succeeded, but Backspin could not finish loading your player account.{" "}
            {e instanceof Error ? e.message : String(e)}
          </div>
        </section>
      </main>
    );
  }

  if (!isProfileComplete(player)) redirect("/profile");

  const tournaments = await listOpenTournaments(supabase);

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
      <div className="eyebrow">TOURNAMENTS</div>
      <h1>Open Tournaments</h1>
      {tournaments.length ? (
        <div className="stack">
          {tournaments.map((t) => (
            <Link key={t.tournament_id} href={`/tournaments/${t.tournament_id}`} className="card card-link">
              <h2 style={{ margin: "0 0 6px" }}>{t.name}</h2>
              <p className="muted" style={{ margin: 0 }}>
                {fmtDate(t.start_at)}–{fmtDate(t.end_at)} · {t.venue || "Backspin Tennis Club"}
              </p>
              <p className="small muted">
                {isRegistrationOpen(t) ? `Registration closes ${fmtDate(t.registration_close_at)}` : "Registration not open"}
              </p>
            </Link>
          ))}
        </div>
      ) : (
        <div className="card wide center">
          <h2>No tournaments available</h2>
          <p className="muted">There is no open tournament available for registration right now.</p>
        </div>
      )}
    </PlayerShell>
  );
}
