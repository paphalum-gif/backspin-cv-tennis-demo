"use client";

import { useState } from "react";
import Spinner from "@/components/Spinner";
import RequiredLabel from "@/components/RequiredLabel";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { Registration } from "@/lib/admin/types";

export default function ReviewActions({ registration: a, backHref }: { registration: Registration; backHref: string }) {
  const router = useRouter();
  const [note, setNote] = useState(a.admin_note ?? "");
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [noteSaving, setNoteSaving] = useState(false);
  const [noteSaved, setNoteSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const status = a.registration_status;

  async function run(fn: (db: ReturnType<typeof createClient>) => PromiseLike<{ error: { message: string } | null }>) {
    setBusy(true);
    setError(null);
    const { error } = await fn(createClient());
    if (error) {
      setError(error.message);
      setBusy(false);
      return;
    }
    router.push(backHref);
    router.refresh();
  }

  const now = () => new Date().toISOString();

  async function saveNote() {
    setNoteSaving(true);
    setError(null);
    setNoteSaved(false);
    const { error: saveError } = await createClient()
      .from("registrations")
      .update({ admin_note: note.trim() || null, updated_at: now() })
      .eq("registration_id", a.registration_id);
    if (saveError) {
      setError(saveError.message);
      setNoteSaving(false);
      return;
    }
    setNoteSaved(true);
    setNoteSaving(false);
    router.refresh();
  }

  // Legacy applications can remain PAYMENT_SUBMITTED until an admin confirms them.
  const confirmLegacyPayment = () =>
    run((db) =>
      db.from("registrations")
        .update({ registration_status: "CONFIRMED", payment_status: "PAID", confirmed_at: now(), admin_note: note || null, updated_at: now() })
        .eq("registration_id", a.registration_id)
        .eq("registration_status", "PAYMENT_SUBMITTED"),
    );

  const reject = () => {
    if (!reason.trim()) {
      setError("Please enter a reason for rejection.");
      return;
    }
    return run((db) =>
      db.from("registrations")
        .update({ registration_status: "REJECTED", reject_reason: reason.trim(), admin_note: note || null, updated_at: now() })
        .eq("registration_id", a.registration_id),
    );
  };

  const release = () =>
    run(async (db) => {
      const r = await db.from("registrations")
        .update({ registration_status: "PAYMENT_REQUIRED", payment_status: "PENDING", admin_note: note || null, updated_at: now() })
        .eq("registration_id", a.registration_id);
      if (r.error) return r;
      const { data: { user } } = await db.auth.getUser();
      return db.from("waiting_list_entries")
        .update({ state: "RELEASED", released_at: now(), released_by: user?.id ?? null })
        .eq("registration_id", a.registration_id);
    });

  const canReject = ["SUBMITTED", "PAYMENT_REQUIRED", "PAYMENT_SUBMITTED", "WAITING_LIST", "CONFIRMED"].includes(status);

  return (
    <>
      <div className="card">
        <h2>Actions</h2>
        <div className="actions stack">
          {status === "WAITING_LIST" && (
            <>
              <button className="btn" onClick={release} disabled={busy}>{busy && <Spinner />}Release Slot</button>
              <button className="btn ghost" onClick={() => router.push(backHref)} disabled={busy}>Keep on Waiting List</button>
            </>
          )}
          {status === "PAYMENT_SUBMITTED" && (
            <button className="btn" onClick={confirmLegacyPayment} disabled={busy}>{busy && <Spinner />}Confirm Payment / Application</button>
          )}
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
        {error && <div className="notice red">{error}</div>}
      </div>
      <div className="card">
        <h2>Admin Note</h2>
        <textarea rows={5} value={note} onChange={(e) => { setNote(e.target.value); setNoteSaved(false); }} placeholder="Write an internal note about this application..." />
        <div className="actions">
          <button className="btn" onClick={saveNote} disabled={noteSaving || busy}>
            {noteSaving && <Spinner />}Save Note
          </button>
          {noteSaved && <span className="muted small">Note saved.</span>}
        </div>
        <p className="muted small">Save this note independently. It will not approve, reject, or change the application status.</p>
      </div>
    </>
  );
}
