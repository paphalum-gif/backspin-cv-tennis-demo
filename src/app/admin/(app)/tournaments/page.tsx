import Link from "next/link";
import LinkPending from "@/components/LinkPending";
import { listTournaments, requireAdmin } from "@/lib/admin/server";
import { getTournamentBannerUrl } from "@/lib/tournament-assets";
import { fmtDateTime } from "@/lib/tournaments";

export default async function TournamentsPage() {
  const { supabase } = await requireAdmin();
  const tournaments = await listTournaments(supabase);
  const bannerUrls = new Map<string, string | null>(
    await Promise.all(
      tournaments.map(async (x) => [x.tournament_id, await getTournamentBannerUrl(supabase, x.banner_path)] as const),
    ),
  );
  return (
    <>
      <div className="top">
        <div>
          <h1>Tournaments</h1>
          <div className="muted">Create and manage reusable tournaments.</div>
        </div>
        <Link className="btn" href="/admin/tournaments/new"><LinkPending />
          + Create Tournament
        </Link>
      </div>
      {tournaments.length ? (
        tournaments.map((x) => (
          <div className="card" key={x.tournament_id}>
            {bannerUrls.get(x.tournament_id) && (
              <div className="tournament-admin-list-banner">
                <img src={bannerUrls.get(x.tournament_id) ?? ""} alt={x.name} />
              </div>
            )}
            <div className="top">
              <div>
                <h2 style={{ margin: 0 }}>{x.name}</h2>
                <div className="muted">{x.venue || "—"}</div>
                <div className="small muted">
                  Registration: {fmtDateTime(x.registration_open_at)} – {fmtDateTime(x.registration_close_at)}
                </div>
              </div>
              <span className="badge blue">{x.status}</span>
            </div>
            <div className="actions" style={{ justifyContent: "flex-start" }}>
              <Link className="btn secondary" href={`/admin?t=${x.tournament_id}`}><LinkPending />
                Open Dashboard
              </Link>
              <Link className="btn ghost" href={`/admin/tournaments/${x.tournament_id}/edit`}><LinkPending />
                Edit
              </Link>
            </div>
          </div>
        ))
      ) : (
        <div className="card empty muted">No tournaments yet. Create your first tournament to start registration management.</div>
      )}
    </>
  );
}
