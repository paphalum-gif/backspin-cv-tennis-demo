"use client";

import { useState } from "react";
import LinkPending from "@/components/LinkPending";
import Link from "next/link";
import { REGISTRATION_STATUSES, type Registration } from "@/lib/admin/types";
import { EligibilityBadge, StatusBadge } from "../StatusBadge";

export default function ApplicationTable({
  registrations,
  tournamentId,
}: {
  registrations: Registration[];
  tournamentId?: string;
}) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [category, setCategory] = useState("");
  const [eligibility, setEligibility] = useState("");
  const [payment, setPayment] = useState("");
  const q = query.toLowerCase();
  const rows = registrations.filter(
    (a) =>
      (!status || a.registration_status === status) &&
      (!category || a.divisions?.name === category) &&
      (!eligibility || (a.eligibility_result || "") === eligibility) &&
      (!payment || (a.payment_status || "") === payment) &&
      (!q || `${a.players?.name ?? ""} ${a.application_snapshot?.partner?.name ?? ""} ${a.divisions?.name ?? ""}`.toLowerCase().includes(q)),
  );

  return (
    <>
      <div className="toolbar">
        <input placeholder="Search singles / doubles player or partner" value={query} onChange={(e) => setQuery(e.target.value)} />
        <select value={category} onChange={(e) => setCategory(e.target.value)}><option value="">All categories</option>{Array.from(new Set(registrations.map((a) => a.divisions?.name).filter((v): v is string => Boolean(v)))).sort().map((v) => <option key={v} value={v}>{v}</option>)}</select>
        <select value={eligibility} onChange={(e) => setEligibility(e.target.value)}><option value="">All eligibility</option>{Array.from(new Set(registrations.map((a) => a.eligibility_result).filter((v): v is string => Boolean(v)))).sort().map((v) => <option key={v} value={v}>{v}</option>)}</select>
        <select value={payment} onChange={(e) => setPayment(e.target.value)}><option value="">All payment</option>{Array.from(new Set(registrations.map((a) => a.payment_status).filter((v): v is string => Boolean(v)))).sort().map((v) => <option key={v} value={v}>{v}</option>)}</select>
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {REGISTRATION_STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>
      <div className="card">
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Player / Partner</th>
                <th>Category</th>
                <th>Registered</th>
                <th>Eligibility</th>
                <th>Payment</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows.length ? (
                rows.map((a) => (
                  <tr key={a.registration_id}>
                    <td>
                      <b>{a.players?.name || "—"}</b>
                      <div className="muted small">{a.players?.phone || ""}</div>
                      {a.application_snapshot?.partner?.name && <div className="muted small">Partner: {a.application_snapshot.partner.name}</div>}
                    </td>
                    <td>{a.divisions?.name || "—"}</td>
                    <td>{a.submitted_at ? new Date(a.submitted_at).toLocaleString("en-GB", { timeZone: "Asia/Bangkok", dateStyle: "medium", timeStyle: "short" }) : "—"}</td>
                    <td>
                      <EligibilityBadge value={a.eligibility_result} />
                    </td>
                    <td>{a.payment_status || "—"}</td>
                    <td>
                      <StatusBadge value={a.registration_status} />
                    </td>
                    <td>
                      <Link
                        className="btn secondary"
                        href={`/admin/applications/${a.registration_id}${tournamentId ? `?t=${tournamentId}` : ""}`}
                      ><LinkPending />
                        Review
                      </Link>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="empty">
                    No applications.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
