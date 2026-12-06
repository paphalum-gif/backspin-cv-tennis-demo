"use client";

import { useState } from "react";
import Spinner from "@/components/Spinner";
import RequiredLabel from "@/components/RequiredLabel";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { Registration } from "@/lib/admin/types";

type Tab = "actions" | "note";

export default function ReviewActions({ registration: a, backHref }: { registration: Registration; backHref: string }) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("actions");
  const [note, setNote] = useState(a.admin_note ?? "");
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const status = a.registration_status;

  async function run(fn: (db: ReturnType<typeof createClient>) => PromiseLike<{ error: { message: string } | null }>, returnToList = true) {
    setBusy(true);
    setError(null);
    setSaved(false);
    const { error } = await fn(createClient());
    if (error) {
      setError(error.message);
      setBusy(false);
      return;
    }
    if (returnToList) {
      router.push(backHref);
    } else {
      setSaved(true);
      router.refresh();
    }
    setBusy(false);
  }

  const now = () => new Date().toISOString();
  const saveNote = () => run(
    (db) => db.from("registrations")
      .update({ admin_note: note.trim() || null, updated_at: now() })
      .eq("registration_id", a.registration_id),
    false,
  );

  const reject = () => {
    if (!reason.trim()) {
      setError("Please enter a reason for rejection.");
      return;
    }
    return run((db) =>
      db.from("registrations")
        .update({ registration_status: "REJECTED", reject_reason: reason.trim(), admin_note: note.trim() || null, updated_at: now() })
        .eq("registration_id", a.registration_id),
    );
  };

  const canReject = ["SUBMITTED", "PAYMENT_REQUIRED", "PAYMENT_SUBMITTED", "WAITING_LIST", "CONFIRMED"].includes(status);

  return (
    <div className="card">
      <div className="actions" role="tablist" aria-label="Admin review sections" style={{ marginBottom: 18 }}>
        <button type="button" className={tab === "actions" ? "btn" : "btn ghost"} role="tab" aria-selected={tab === "actions"} onClick={() => { setTab("actions"); setError(null); }}>Application Actions</button>
        <button type="button" className={tab === "note" ? "btn" : "btn ghost"} role="tab" aria-selected={tab === "note"} onClick={() => { setTab("note"); setError(null); }}>Admin Note</button>
      </div>

      {tab === "actions" ? (
        <>
          <h2>Actions</h2>
          <div className="actions stack">
            {canReject && !rejecting && (
              <button className="btn danger" onClick={() => setRejecting(true)} disabled={busy}>Reject Application</button>
            )}
            {!canReject && <p className="muted">No actions for {status.replaceAll("_", " ")}.</p>}
          </div>
          {rejecting && (
            <div style={{ marginTop: 14 }}>
              <label className="field">
                <span><RequiredLabel text="Reason for rejection *" /></span>
                <textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} autoFocus />
              </label>
              <div className="actions">
                <button className="btn ghost" onClick={() => setRejecting(false)} disabled={busy}>Cancel</button>
                <button className="btn danger" onClick={reject} disabled={busy}>{busy && <Spinner />}Confirm Reject</button>
              </div>
            </div>
          )}
        </>
      ) : (
        <>
          <h2>Admin Note</h2>
          <p className="muted">บันทึกภายในสำหรับทีม Admin เท่านั้น การบันทึก Note จะไม่เปลี่ยนสถานะใบสมัครหรือสถานะการชำระเงิน</p>
          <label className="field">
            <span>Note</span>
            <textarea rows={7} value={note} onChange={(e) => { setNote(e.target.value); setSaved(false); }} placeholder="Write an internal note..." />
          </label>
          <div className="actions">
            <button className="btn" onClick={saveNote} disabled={busy}>{busy && <Spinner />}Save Note</button>
            {saved && <span className="muted small">Note saved. Application status unchanged.</span>}
          </div>
        </>
      )}
      {error && <div className="notice red">{error}</div>}
    </div>
  );
}
