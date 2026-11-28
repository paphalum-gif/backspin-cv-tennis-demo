"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Player = { player_id: string; name: string | null; phone: string | null };
type Tournament = { tournament_id: string; name: string };
type Division = { division_id: string; tournament_id: string; name: string; format: string; level: number };
type Champion = {
  champion_history_id: string; tournament_id: string; division_id: string; champion_player_id: string | null;
  result_status: string; champion_team: unknown; recorded_at: string;
  players?: { name: string | null } | null; tournaments?: { name: string } | null;
  divisions?: { name: string; format: string; level: number } | null;
};

export default function ChampionManager({ players, tournaments, divisions, records }: {
  players: Player[]; tournaments: Tournament[]; divisions: Division[]; records: Champion[];
}) {
  const router = useRouter();
  const [playerId,setPlayerId]=useState(""); const [tournamentId,setTournamentId]=useState(""); const [divisionId,setDivisionId]=useState("");
  const [busy,setBusy]=useState(false); const [message,setMessage]=useState<string|null>(null);
  const availableDivisions=useMemo(()=>divisions.filter(d=>!tournamentId||d.tournament_id===tournamentId),[divisions,tournamentId]);

  async function addChampion() {
    if(!playerId||!tournamentId||!divisionId){setMessage("Select player, tournament and category.");return;}
    setBusy(true); setMessage(null);
    const {error}=await createClient().from("champion_history").insert({
      champion_player_id:playerId,tournament_id:tournamentId,division_id:divisionId,result_status:"CHAMPION",recorded_at:new Date().toISOString()
    });
    setBusy(false);
    if(error){setMessage(error.message);return;}
    setPlayerId("");setTournamentId("");setDivisionId("");setMessage("Champion record added.");router.refresh();
  }

  async function removeChampion(id:string){
    if(!window.confirm("Remove this champion record?"))return;
    setBusy(true);setMessage(null);
    const {error}=await createClient().from("champion_history").delete().eq("champion_history_id",id);
    setBusy(false);if(error){setMessage(error.message);return;}router.refresh();
  }

  return <div className="stack">
    <section className="card">
      <h2>Add Backspin Champion</h2>
      <p className="muted">Champion records are used by the eligibility engine for future registrations.</p>
      <div className="grid">
        <label className="field"><span>Player</span><select value={playerId} onChange={e=>setPlayerId(e.target.value)}>
          <option value="">Select player</option>{players.map(p=><option key={p.player_id} value={p.player_id}>{p.name||"Unnamed"}{p.phone?" · "+p.phone:""}</option>)}
        </select></label>
        <label className="field"><span>Tournament</span><select value={tournamentId} onChange={e=>{setTournamentId(e.target.value);setDivisionId("");}}>
          <option value="">Select tournament</option>{tournaments.map(t=><option key={t.tournament_id} value={t.tournament_id}>{t.name}</option>)}
        </select></label>
        <label className="field"><span>Category</span><select value={divisionId} onChange={e=>setDivisionId(e.target.value)}>
          <option value="">Select category</option>{availableDivisions.map(d=><option key={d.division_id} value={d.division_id}>{d.name} · {d.format} · Level {d.level}</option>)}
        </select></label>
      </div>
      {message&&<div className="notice">{message}</div>}
      <button className="btn" onClick={addChampion} disabled={busy}>Add Champion Record</button>
    </section>
    <section className="card">
      <h2>Backspin Champion Records</h2>
      <div className="table-wrap"><table className="table"><thead><tr><th>Player</th><th>Tournament</th><th>Category</th><th>Result</th><th>Recorded</th><th></th></tr></thead><tbody>
        {records.length?records.map(r=><tr key={r.champion_history_id}>
          <td>{r.players?.name||"—"}</td><td>{r.tournaments?.name||"—"}</td>
          <td>{r.divisions?r.divisions.name+" · "+r.divisions.format+" · L"+r.divisions.level:"—"}</td><td>{r.result_status}</td>
          <td>{new Date(r.recorded_at).toLocaleDateString("en-GB")}</td>
          <td><button className="btn secondary" onClick={()=>removeChampion(r.champion_history_id)} disabled={busy}>Remove</button></td>
        </tr>):<tr><td colSpan={6} className="empty">No Backspin Champion records.</td></tr>}
      </tbody></table></div>
    </section>
  </div>;
}
