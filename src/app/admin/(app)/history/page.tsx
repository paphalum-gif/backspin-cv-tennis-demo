import { requireAdmin } from "@/lib/admin/server";
import ChampionManager from "./ChampionManager";

type Row = {
  external_history_id: string; tournament_name: string | null; tournament_year: number | null;
  format: string | null; level: number | null; result: string | null; partner_name: string | null;
  players: { name: string | null } | null;
};

export default async function HistoryPage() {
  const { supabase } = await requireAdmin();
  const [external,players,tournaments,divisions,champions]=await Promise.all([
    supabase.from("external_tournament_history").select("*,players(name)").order("tournament_year",{ascending:false}),
    supabase.from("players").select("player_id,name,phone").order("name"),
    supabase.from("tournaments").select("tournament_id,name").order("start_at",{ascending:false}),
    supabase.from("divisions").select("division_id,tournament_id,name,format,level").order("sort_order"),
    supabase.from("champion_history").select("champion_history_id,tournament_id,division_id,champion_player_id,result_status,champion_team,recorded_at,players(name),tournaments(name),divisions(name,format,level)").order("recorded_at",{ascending:false})
  ]);
  if(external.error)throw external.error;if(players.error)throw players.error;if(tournaments.error)throw tournaments.error;if(divisions.error)throw divisions.error;if(champions.error)throw champions.error;
  const rows=(external.data||[]) as Row[];

  return <>
    <div className="top"><div><h1>Player History</h1><div className="muted">External tournament history and Backspin Champion records.</div></div></div>
    <ChampionManager players={(players.data||[]) as any} tournaments={(tournaments.data||[]) as any} divisions={(divisions.data||[]) as any} records={(champions.data||[]) as any}/>
    <section className="card"><h2>External Tournament History</h2><div className="table-wrap"><table className="table">
      <thead><tr><th>Player</th><th>Tournament</th><th>Year</th><th>Format</th><th>Level</th><th>Result</th><th>Partner</th></tr></thead>
      <tbody>{rows.length?rows.map(h=><tr key={h.external_history_id}><td>{h.players?.name||"—"}</td><td>{h.tournament_name||"—"}</td><td>{h.tournament_year??"—"}</td><td>{h.format||"—"}</td><td>{h.level??"—"}</td><td>{h.result||"—"}</td><td>{h.partner_name||"—"}</td></tr>):<tr><td colSpan={7} className="empty">No external tournament history.</td></tr>}</tbody>
    </table></div></section>
  </>;
}
