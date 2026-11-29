"use client";

import { useState } from "react";
import Spinner from "@/components/Spinner";
import RequiredLabel from "@/components/RequiredLabel";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { dict, type Lang } from "@/lib/i18n";

const MAX_BYTES = 10 * 1024 * 1024;

// Takes `lang`, not dictionary text: the dictionary contains functions, which cannot be passed to a Client Component.
export default function PaymentForm({ registrationId, lang }: { registrationId: string; lang: Lang }) {
  const tx = dict(lang).payment;
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const file = f.get("slip");
    if (!(file instanceof File) || file.size === 0) return setError(tx.errNoFile);
    if (file.size > MAX_BYTES) return setError(tx.errTooBig);
    setBusy(true);
    setError(null);
    const db = createClient();
    const path = `${registrationId}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    const up = await db.storage.from("payment-slips").upload(path, file, { upsert: false });
    if (up.error) {
      setError(`${tx.errUpload} ${up.error.message}`);
      setBusy(false);
      return;
    }
    const { error } = await db.rpc("submit_payment_slip", {
      p_registration_id: registrationId,
      p_slip_path: path,
      p_reference: String(f.get("reference") || ""),
    });
    if (error) {
      setError(`${tx.errSubmit} ${error.message}`);
      setBusy(false);
      return;
    }
    router.replace(`/applications/${registrationId}?paid=1`);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit}>
      <label className="field">
        <span><RequiredLabel text={tx.slip} /></span>
        <input type="file" name="slip" accept="image/*,.pdf" required />
      </label>
      <label className="field" style={{ marginTop: 12 }}>
        <span>{tx.reference}</span>
        <input name="reference" placeholder={tx.referencePh} />
      </label>
      <div className="notice">{tx.reviewNote}</div>
      {error && <div className="notice red">{error}</div>}
      <button className="btn" type="submit" disabled={busy}>{busy ? <><Spinner />{tx.submitting}</> : tx.submit}</button>
    </form>
  );
}
