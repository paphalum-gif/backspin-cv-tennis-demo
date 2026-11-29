import Link from "next/link";
import { notFound } from "next/navigation";
import PlayerShell from "@/components/PlayerShell";
import { requirePlayer } from "@/lib/current-player";
import { money } from "@/lib/admin/types";
import { loadMyRegistration } from "@/lib/my-registrations";
import { STATUS_LABEL, fmtDateTime, statusColor } from "@/lib/tournaments";

const STEPS = [
  { title: "Application submitted", sub: "Registration details received" },
  { title: "Payment slip submitted", sub: "Payment is ready for verification" },
  { title: "Admin review", sub: "Admin will review your application and payment" },
  { title: "Confirmed", sub: "You’ll be notified after approval" },
];
const DONE: Record<string, number> = { PAYMENT_REQUIRED: 1, PAYMENT_SUBMITTED: 2, CONFIRMED: 4 };

const HEAD: Record<string, { title: string; text: string }> = {
  PAYMENT_REQUIRED: { title: "Payment required", text: "Your application is in. Pay for this category to continue." },
  PAYMENT_SUBMITTED: {
    title: "Payment slip submitted",
    text: "Your payment slip has been received successfully. Your application is now waiting for Admin review.",
  },
  CONFIRMED: { title: "You're in.", text: "Payment verified and application confirmed by Admin." },
  WAITING_LIST: {
    title: "You're on the waiting list.",
    text: "This category is currently full. You do not need to pay. Admin will notify you if a place becomes available. Queue position is not displayed.",
  },
  REJECTED: { title: "Application not accepted", text: "" },
  SUBMITTED: { title: "Application submitted", text: "Admin will review your application." },
};

export default async function ApplicationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, player } = await requirePlayer();
  const a = await loadMyRegistration(supabase, player.player_id, id);
  if (!a) notFound();
  const s = a.registration_status;
  const head = HEAD[s] ?? { title: STATUS_LABEL[s] ?? s, text: "" };
  const done = DONE[s];
  const summary = `${money(a.divisions?.fee)} · ${STATUS_LABEL[s] ?? s}${s === "PAYMENT_SUBMITTED" ? " · Awaiting Admin review" : ""}`;

  return (
    <PlayerShell>
      <div className="card status-card">
        <div className="center">
          <span className={`badge ${statusColor(s)}`}>{(STATUS_LABEL[s] ?? s).toUpperCase()}</span>
          <h1>{head.title}</h1>
          {head.text && <p className="muted">{head.text}</p>}
          {s === "REJECTED" && (
            <div className="notice red">{a.reject_reason || a.eligibility_reason || "Please contact the organizer for details."}</div>
          )}
        </div>

        {done !== undefined && (
          <div className="steps">
            {STEPS.map((st, i) => (
              <div key={st.title} className={i < done ? "done" : i === done ? "current" : ""}>
                <i>{i < done ? "✓" : i + 1}</i>
                <div>
                  <b>{st.title}</b>
                  <small className="muted">{st.sub}</small>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="summary-box">
          <b>{a.divisions?.name}</b>
          <div>{summary}</div>
        </div>

        <div className="kv"><span>Tournament</span><span>{a.tournaments?.name}</span></div>
        <div className="kv"><span>Preferred date</span><span>{a.application_snapshot?.preferred_competition_date_label || a.application_snapshot?.preferred_competition_date || "—"}</span></div>
        {a.application_snapshot?.partner?.name && <div className="kv"><span>Partner</span><span>{a.application_snapshot.partner.name}</span></div>}
        <div className="kv"><span>Submitted</span><span>{fmtDateTime(a.submitted_at)}</span></div>

        <div className="actions">
          {s === "PAYMENT_REQUIRED" ? (
            <>
              <Link className="btn secondary" href="/applications">My Applications</Link>
              <Link className="btn" href={`/applications/${a.registration_id}/pay`}>Pay Now</Link>
            </>
          ) : (
            <Link className="btn" href="/applications">View My Applications</Link>
          )}
        </div>
      </div>
    </PlayerShell>
  );
}
