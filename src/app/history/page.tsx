import Link from "next/link";
import PlayerShell from "@/components/PlayerShell";
import { requirePlayer } from "@/lib/current-player";
import { MY_REGISTRATION_SELECT, type MyRegistration } from "@/lib/my-registrations";
import { fmtDate, statusColor } from "@/lib/tournaments";
import { getI18n } from "@/lib/lang";
import { opt } from "@/lib/i18n";

type External = {
  external_history_id: string;
  tournament_name: string;
  tournament_year: number | null;
  format: string;
  level: number | null;
  result: string | null;
  partner_name: string | null;
};

export default async function HistoryPage() {
  const { supabase, player } = await requirePlayer();
  const [regs, ext] = await Promise.all([
    supabase.from("registrations").select(MY_REGISTRATION_SELECT).eq("main_player_id", player.player_id).order("submitted_at", { ascending: false }),
    supabase.from("external_tournament_history").select("*").eq("player_id", player.player_id).order("tournament_year", { ascending: false }),
  ]);
  if (regs.error) throw regs.error;
  if (ext.error) throw ext.error;
  const backspin = (regs.data || []) as unknown as MyRegistration[];
  const external = (ext.data || []) as External[];
  const { lang, t } = await getI18n();
  const tx = t.history;

  return (
    <PlayerShell>
      <div className="eyebrow">{tx.eyebrow}</div>
      <h1>{tx.title}</h1>
      <p className="muted">{tx.desc}</p>

      <div className="card wide">
        <h2 style={{ marginTop: 0 }}>{tx.backspin}</h2>
        {backspin.length ? (
          <table className="table-simple">
            <thead><tr><th>{tx.colTournament}</th><th>{tx.colCategory}</th><th>{tx.colDate}</th><th>{tx.colStatus}</th></tr></thead>
            <tbody>
              {backspin.map((r) => (
                <tr key={r.registration_id}>
                  <td><Link href={`/applications/${r.registration_id}`}>{r.tournaments?.name}</Link></td>
                  <td>{r.divisions?.name}</td>
                  <td>{fmtDate(r.tournaments?.start_at, lang)}</td>
                  <td><span className={`badge ${statusColor(r.registration_status)}`}>{t.status[r.registration_status] ?? r.registration_status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="muted">{tx.noBackspin}</p>
        )}
      </div>

      <div className="card wide">
        <h2 style={{ marginTop: 0 }}>{tx.external}</h2>
        {external.length ? (
          <table className="table-simple">
            <thead><tr><th>{tx.colTournament}</th><th>{tx.colYear}</th><th>{tx.colFormat}</th><th>{tx.colLevel}</th><th>{tx.colResult}</th></tr></thead>
            <tbody>
              {external.map((h) => (
                <tr key={h.external_history_id}>
                  <td>{h.tournament_name}{h.partner_name ? <div className="small muted">{tx.with(h.partner_name)}</div> : null}</td>
                  <td>{h.tournament_year ?? "—"}</td>
                  <td>{opt(lang, h.format)}</td>
                  <td>{h.level ?? "—"}</td>
                  <td>{h.result ? opt(lang, h.result) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="muted">{tx.noExternal}</p>
        )}
      </div>
    </PlayerShell>
  );
}
