import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import PlayerShell from "@/components/PlayerShell";
import { requirePlayer } from "@/lib/current-player";
import { money } from "@/lib/admin/types";
import { loadMyRegistration } from "@/lib/my-registrations";
import { fmtDateTime } from "@/lib/tournaments";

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

  return (
    <PlayerShell>
      <div className="eyebrow">PAYMENT · STEP 1 OF 2</div>
      <h1>Payment</h1>
      <p className="muted">Pay for this category only.</p>
      <div className="stepper">
        <span className="on" />
        <span />
      </div>

      <div className="card wide">
        <h2 style={{ marginTop: 0 }}>Summary</h2>
        <div className="kv"><span>Tournament</span><span>{a.tournaments?.name}</span></div>
        <div className="kv"><span>Category</span><span>{a.divisions?.name}</span></div>
        {doubles && <div className="kv"><span>Partner</span><span>{a.application_snapshot?.partner?.name || "—"}</span></div>}
        <div className="kv total"><span>Amount</span><span>{money(a.divisions?.fee)}</span></div>
      </div>

      <div className="card wide center">
        <h2 style={{ marginTop: 0 }}>Tournament Payment QR</h2>
        {qrUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="qr" src={qrUrl} alt="Payment QR code" />
        ) : (
          <p className="muted">QR code not available. Please contact the organizer.</p>
        )}
        <b>{a.tournaments?.payment_account_name || "Backspin Tennis Club"}</b>
        <p className="muted">Tournament payment account</p>
        <div className="notice yellow">Payment deadline: {fmtDateTime(a.tournaments?.payment_deadline_at)}</div>
        <div className="actions">
          <Link className="btn secondary" href={`/applications/${id}`}>Pay Later</Link>
          <Link className="btn" href={`/applications/${id}/pay/upload`}>I&apos;ve Paid · Upload Slip</Link>
        </div>
      </div>
    </PlayerShell>
  );
}
