import Link from "next/link";
import LinkPending from "@/components/LinkPending";
import PlayerShell from "@/components/PlayerShell";
import { requirePlayer } from "@/lib/current-player";
import { money } from "@/lib/admin/types";
import { MY_REGISTRATION_SELECT, type MyRegistration } from "@/lib/my-registrations";
import { fmtDate, statusColor } from "@/lib/tournaments";
import { getI18n } from "@/lib/lang";

export default async function ApplicationsPage() {
  const { supabase, player } = await requirePlayer();
  const { data, error } = await supabase
    .from("registrations")
    .select(MY_REGISTRATION_SELECT)
    .eq("main_player_id", player.player_id)
    .order("submitted_at", { ascending: false });
  if (error) throw error;
  const apps = (data || []) as unknown as MyRegistration[];
  const { lang, t } = await getI18n();
  const tx = t.applications;
  const CTA: Record<string, string> = { PAYMENT_REQUIRED: tx.payNow, WAITING_LIST: tx.viewWaiting };

  return (
    <PlayerShell>
      <div className="eyebrow">{tx.eyebrow}</div>
      <h1>{tx.title}</h1>
      <p className="muted">{tx.desc}</p>
      <div className="stack">
        {apps.length ? (
          apps.map((a) => (
            <Link
              key={a.registration_id}
              href={a.registration_status === "PAYMENT_REQUIRED" ? `/applications/${a.registration_id}/pay` : `/applications/${a.registration_id}`}
              className="card card-link"
            ><LinkPending />
              <div className="category-foot">
                <div>
                  <h2 style={{ margin: "0 0 4px" }}>{a.divisions?.name ?? "Registration"}</h2>
                  <div className="muted small">
                    {a.tournaments?.name} · {money(a.divisions?.fee)} · {tx.submitted(fmtDate(a.submitted_at, lang))}
                  </div>
                </div>
                <span className={`badge ${statusColor(a.registration_status)}`}>
                  {t.status[a.registration_status] ?? a.registration_status}
                </span>
              </div>
              {CTA[a.registration_status] && <div className="btn" style={{ marginTop: 14 }}>{CTA[a.registration_status]}</div>}
            </Link>
          ))
        ) : (
          <div className="card center">
            <h2>{tx.noneTitle}</h2>
            <Link className="btn" href="/"><LinkPending />{tx.viewTournaments}</Link>
          </div>
        )}
      </div>
      <div className="notice">{tx.waitingNote}</div>
    </PlayerShell>
  );
}
