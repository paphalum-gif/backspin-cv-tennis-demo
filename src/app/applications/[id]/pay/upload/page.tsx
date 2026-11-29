import Link from "next/link";
import LinkPending from "@/components/LinkPending";
import { notFound, redirect } from "next/navigation";
import PlayerShell from "@/components/PlayerShell";
import { requirePlayer } from "@/lib/current-player";
import { money } from "@/lib/admin/types";
import { loadMyRegistration } from "@/lib/my-registrations";
import PaymentForm from "../../PaymentForm";
import { getI18n } from "@/lib/lang";

/** Payment 2: upload the transfer slip. */
export default async function UploadSlipPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, player } = await requirePlayer();
  const a = await loadMyRegistration(supabase, player.player_id, id);
  if (!a) notFound();
  if (a.registration_status !== "PAYMENT_REQUIRED") redirect(`/applications/${id}`);
  const { lang, t } = await getI18n();

  return (
    <PlayerShell>
      <div className="eyebrow">{t.payment.step2}</div>
      <h1>{t.payment.uploadTitle}</h1>
      <p className="muted">
        {a.divisions?.name} · {money(a.divisions?.fee)}
      </p>
      <div className="stepper">
        <span className="on" />
        <span className="on" />
      </div>
      <div className="card wide">
        <PaymentForm registrationId={id} lang={lang} />
        <Link className="btn secondary" href={`/applications/${id}/pay`}><LinkPending />{t.payment.backToDetails}</Link>
      </div>
    </PlayerShell>
  );
}
