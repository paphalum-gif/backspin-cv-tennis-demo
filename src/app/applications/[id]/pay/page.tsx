import Link from "next/link";
import LinkPending from "@/components/LinkPending";
import { notFound, redirect } from "next/navigation";
import PlayerShell from "@/components/PlayerShell";
import { requirePlayer } from "@/lib/current-player";
import { money } from "@/lib/admin/types";
import { loadMyRegistration } from "@/lib/my-registrations";
import { fmtDateTime } from "@/lib/tournaments";
import { getI18n } from "@/lib/lang";

/** Payment 1: what to pay and where. */
export default async function PayPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, player } = await requirePlayer();
  const a = await loadMyRegistration(supabase, player.player_id, id);
  if (!a) notFound();
  if (a.registration_status !== "PAYMENT_REQUIRED") redirect(`/applications/${id}`);

  const qrPath = a.tournaments?.payment_qr_path;
  const qrUrl = qrPath ? (await supabase.storage.from("payment-slips").createSignedUrl(qrPath, 3600)).data?.signedUrl ?? null : null;
  const doubles = a.divisions?.format === "DOUBLES";
  const { lang, t } = await getI18n();
  const tx = t.payment;

  return (
    <PlayerShell>
      <div className="eyebrow">{tx.step1}</div>
      <h1>{tx.title}</h1>
      <p className="muted">{tx.desc}</p>
      <div className="stepper">
        <span className="on" />
        <span />
      </div>

      <div className="card wide">
        <h2 style={{ marginTop: 0 }}>{tx.summary}</h2>
        <div className="kv"><span>{tx.tournament}</span><span>{a.tournaments?.name}</span></div>
        <div className="kv"><span>{tx.category}</span><span>{a.divisions?.name}</span></div>
        {doubles && <div className="kv"><span>{tx.partner}</span><span>{a.application_snapshot?.partner?.name || "—"}</span></div>}
        <div className="kv total"><span>{tx.amount}</span><span>{money(a.divisions?.fee)}</span></div>
      </div>

      <div className="card wide center">
        <h2 style={{ marginTop: 0 }}>{tx.qrTitle}</h2>
        {qrUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="qr" src={qrUrl} alt="Payment QR code" />
        ) : (
          <p className="muted">{tx.qrMissing}</p>
        )}
        <b>{a.tournaments?.payment_account_name || "Backspin Tennis Club"}</b>
        <p className="muted">{tx.account}</p>
        <div className="notice yellow">{tx.deadline(fmtDateTime(a.tournaments?.payment_deadline_at, lang))}</div>
        <div className="actions">
          <Link className="btn secondary" href={`/applications/${id}`}><LinkPending />{tx.payLater}</Link>
          <Link className="btn" href={`/applications/${id}/pay/upload`}><LinkPending />{tx.paid}</Link>
        </div>
      </div>
    </PlayerShell>
  );
}
