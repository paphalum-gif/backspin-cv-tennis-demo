import { requireAdmin } from "@/lib/admin/server";
import { addChampion, removeChampion } from "./actions";

type HistoryRow = {
  external_history_id: string;
  tournament_name: string | null;
  tournament_year: number | null;
  format: string | null;
  level: number | null;
  result: string | null;
  partner_name: string | null;
  players: { name: string | null } | null;
};

export default async function HistoryPage() {
  const { supabase } = await requireAdmin();
  const [external, players, tournaments, divisions, champions] = await Promise.all([
    supabase.from("external_tournament_history").select("*,players(name)").order("tournament_year", { ascending: false }),
    supabase.from("players").select("player_id,name,phone").order("name"),
    supabase.from("tournaments").select("tournament_id,name").order("start_at", { ascending: false }),
    supabase.from("divisions").select("division_id,tournament_id,name,format,level").order("sort_order"),
    supabase.from("champion_history").select("champion_history_id,tournament_id,division_id,champion_player_id,result_status,recorded_at").order("recorded_at", { ascending: false }),
  ]);
  if (external.error) throw external.error;
  if (players.error) throw players.error;
  if (tournaments.error) throw tournaments.error;
  if (divisions.error) throw divisions.error;
  if (champions.error) throw champions.error;

  const rows = (external.data || []) as HistoryRow[];
  const playerMap = new Map((players.data || []).map((p) => [p.player_id, p]));
  const tournamentMap = new Map((tournaments.data || []).map((t) => [t.tournament_id, t]));
  const divisionMap = new Map((divisions.data || []).map((d) => [d.division_id, d]));

  return (
    <>
      <div className="top">
        <div>
          <h1>Player History</h1>
          <div className="muted">External tournament history and Backspin Champion records.</div>
        </div>
      </div>

      <section className="card">
        <h2>Backspin Champion Records</h2>
        <p className="muted">Admin-maintained champion records are used by the eligibility engine for future registrations.</p>
        <form action={addChampion} className="grid">
          <label className="field">
            <span>Player</span>
            <select name="player_id" required>
              <option value="">Select player</option>
              {(players.data || []).map((p) => (
                <option key={p.player_id} value={p.player_id}>{p.name || "Unnamed"}{p.phone ? ` · ${p.phone}` : ""}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Tournament</span>
            <select name="tournament_id" required>
              <option value="">Select tournament</option>
              {(tournaments.data || []).map((t) => <option key={t.tournament_id} value={t.tournament_id}>{t.name}</option>)}
            </select>
          </label>
          <label className="field">
            <span>Category</span>
            <select name="division_id" required>
              <option value="">Select category</option>
              {(divisions.data || []).map((d) => (
                <option key={d.division_id} value={d.division_id}>{d.name} · {d.format} · Level {d.level}</option>
              ))}
            </select>
          </label>
          <div className="actions"><button className="btn" type="submit">Add Champion Record</button></div>
        </form>

        <div className="table-wrap" style={{ marginTop: 18 }}>
          <table className="table">
            <thead><tr><th>Player</th><th>Tournament</th><th>Category</th><th>Result</th><th>Recorded</th><th /></tr></thead>
            <tbody>
              {(champions.data || []).length ? (champions.data || []).map((c) => {
                const p = playerMap.get(c.champion_player_id || "");
                const t = tournamentMap.get(c.tournament_id);
                const d = divisionMap.get(c.division_id);
                return (
                  <tr key={c.champion_history_id}>
                    <td>{p?.name || "—"}</td>
                    <td>{t?.name || "—"}</td>
                    <td>{d ? `${d.name} · ${d.format} · L${d.level}` : "—"}</td>
                    <td>{c.result_status}</td>
                    <td>{new Date(c.recorded_at).toLocaleDateString("en-GB")}</td>
                    <td>
                      <form action={removeChampion}>
                        <input type="hidden" name="champion_history_id" value={c.champion_history_id} />
                        <button className="btn secondary" type="submit">Remove</button>
                      </form>
                    </td>
                  </tr>
                );
              }) : <tr><td colSpan={6} className="empty">No Backspin Champion records.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <h2>External Tournament History</h2>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Player</th><th>Tournament</th><th>Year</th><th>Format</th><th>Level</th><th>Result</th><th>Partner</th></tr></thead>
            <tbody>
              {rows.length ? rows.map((h) => (
                <tr key={h.external_history_id}>
                  <td>{h.players?.name || "—"}</td>
                  <td>{h.tournament_name || "—"}</td>
                  <td>{h.tournament_year ?? "—"}</td>
                  <td>{h.format || "—"}</td>
                  <td>{h.level ?? "—"}</td>
                  <td>{h.result || "—"}</td>
                  <td>{h.partner_name || "—"}</td>
                </tr>
              )) : <tr><td colSpan={7} className="empty">No external tournament history.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
