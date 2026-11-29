import Link from "next/link";
import LinkPending from "@/components/LinkPending";
import { notFound } from "next/navigation";
import PlayerShell from "@/components/PlayerShell";
import { requirePlayer } from "@/lib/current-player";
import { money } from "@/lib/admin/types";
import { loadMyRegistration } from "@/lib/my-registrations";
import { fmtDate, fmtDateTime, statusColor } from "@/lib/tournaments";
import { getI18n } from "@/lib/lang";

/** Preferred date is stored as YYYY-MM-DD; noon UTC keeps it on the same day in Bangkok. */
const fmtDateOnly = (d: string, lang: "en" | "th") => fmtDate(`${d}T12:00:00Z`, lang);

const DONE: Record<string, number> = { PAYMENT_REQUIRED: 1, PAYMENT_SUBMITTED: 2, CONFIRMED: 4 };

export default async function ApplicationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, player } = await requirePlayer();
  const a = await loadMyRegistration(supabase, player.player_id, id);
  if (!a) notFound();
  const { lang, t } = await getI18n();
  const tx = t.application;
  const s = a.registration_status;
  const label = t.status[s] ?? s;
  const [headTitle, headText] = tx.head[s] ?? [label, ""];
  const done = DONE[s];
  const summary = `${money(a.divisions?.fee)} · ${label}${s === "PAYMENT_SUBMITTED" ? ` · ${tx.awaitingReview}` : ""}`;

  return (
    <PlayerShell>
      <div className="card status-card">
        <div className="center">
          <span className={`badge ${statusColor(s)}`}>{label.toUpperCase()}</span>
          <h1>{headTitle}</h1>
          {headText && <p className="muted">{headText}</p>}
          {s === "REJECTED" && (
            <div className="notice red">{a.reject_reason || a.eligibility_reason || tx.rejectedFallback}</div>
          )}
        </div>

        {done !== undefined && (
          <div className="steps">
            {tx.steps.map(([title, sub], i) => (
              <div key={title} className={i < done ? "done" : i === done ? "current" : ""}>
                <i>{i < done ? "✓" : i + 1}</i>
                <div>
                  <b>{title}</b>
                  <small className="muted">{sub}</small>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="summary-box">
          <b>{a.divisions?.name}</b>
          <div>{summary}</div>
        </div>

        <div className="kv"><span>{tx.tournament}</span><span>{a.tournaments?.name}</span></div>
        <div className="kv"><span>{tx.preferredDate}</span><span>{a.application_snapshot?.preferred_competition_date === "ANY" ? t.register.anyDate : a.application_snapshot?.preferred_competition_date ? fmtDateOnly(a.application_snapshot.preferred_competition_date, lang) : "—"}</span></div>
        {a.application_snapshot?.partner?.name && <div className="kv"><span>{tx.partner}</span><span>{a.application_snapshot.partner.name}</span></div>}
        <div className="kv"><span>{tx.submitted}</span><span>{fmtDateTime(a.submitted_at, lang)}</span></div>

        <div className="actions">
          {s === "PAYMENT_REQUIRED" ? (
            <>
              <Link className="btn secondary" href="/applications"><LinkPending />{tx.myApplications}</Link>
              <Link className="btn" href={`/applications/${a.registration_id}/pay`}><LinkPending />{tx.payNow}</Link>
            </>
          ) : (
            <Link className="btn" href="/applications"><LinkPending />{tx.viewMyApplications}</Link>
          )}
        </div>
      </div>
    </PlayerShell>
  );
}
