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
  const [error, setError] = useState<string | null>(null);
  const status = a.registration_status;

  async function run(action: "APPROVE" | "REJECT" | "CONFIRM_PAYMENT" | "RELEASE_WAITING_LIST") {
    setBusy(true);
    setError(null);
    const { error: rpcError } = await createClient().rpc("admin_review_registration", {
      p_registration_id: a.registration_id,
      p_action: action,
      p_reason: action === "REJECT" ? reason.trim() : null,
      p_note: note.trim() || null,
    });
    if (rpcError) {
      setError(rpcError.message);
      setBusy(false);
      return;
    }
    router.push(backHref);
    router.refresh();
  }

  const canReject = ["SUBMITTED", "PAYMENT_REQUIRED", "PAYMENT_SUBMITTED", "WAITING_LIST"].includes(status);

  return (
    <>
      <div className="card">
        <h2>Actions</h2>
        <div className="actions stack">
          {status === "PAYMENT_SUBMITTED" && (
            <button className="btn" onClick={() => run("CONFIRM_PAYMENT")} disabled={busy}>
              {busy && <Spinner />}Confirm Payment / Application
            </button>
          )}
          {status === "SUBMITTED" && (
            <button className="btn" onClick={() => run("APPROVE")} disabled={busy}>
              {busy && <Spinner />}Approve &amp; Request Payment
            </button>
          )}
          {status === "WAITING_LIST" && (
            <>
              <button className="btn" onClick={() => run("RELEASE_WAITING_LIST")} disabled={busy}>
                {busy && <Spinner />}Release Slot
              </button>
              <button className="btn ghost" onClick={() => router.push(backHref)} disabled={busy}>
                Keep on Waiting List
              </button>
            </>
          )}
          {canReject && !rejecting && (
            <button className="btn danger" onClick={() => setRejecting(true)} disabled={busy}>
              Reject Application
            </button>
          )}
          {!canReject && status !== "PAYMENT_SUBMITTED" && status !== "SUBMITTED" && <p className="muted">No actions for {status.replaceAll("_", " ")}.</p>}
        </div>
        {rejecting && (
          <div style={{ marginTop: 14 }}>
            <label className="field">
              <span><RequiredLabel text="Reason for rejection *" /></span>
              <textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} autoFocus />
            </label>
            <div className="actions">
              <button className="btn ghost" onClick={() => setRejecting(false)} disabled={busy}>
                Cancel
              </button>
              <button className="btn danger" onClick={() => run("REJECT")} disabled={busy || !reason.trim()}>
                {busy && <Spinner />}Confirm Reject
              </button>
            </div>
          </div>
        )}
        {error && <div className="notice red">{error}</div>}
      </div>
      <div className="card">
        <h2>Admin Note</h2>
        <textarea rows={5} value={note} onChange={(e) => setNote(e.target.value)} />
        <p className="muted small">Saved with the next action.</p>
      </div>
    </>
  );
}
