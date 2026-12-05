"use client";

import { useState } from "react";
import LinkPending from "@/components/LinkPending";
import Link from "next/link";
import { REGISTRATION_STATUSES, type Registration } from "@/lib/admin/types";
import { EligibilityBadge, StatusBadge } from "../StatusBadge";

const bangkokDate = (value: string) =>
  new Date(value).toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" });

export default function ApplicationTable({
  registrations,
  tournamentId,
}: {
  registrations: Registration[];
  tournamentId?: string;
}) {
  const [query, setQuery] = useState("");
  const [partnerQuery, setPartnerQuery] = useState("");
  const [status, setStatus] = useState("");
  const [category, setCategory] = useState("");
  const [eligibility, setEligibility] = useState("");
  const [payment, setPayment] = useState("");
  const [registeredFrom, setRegisteredFrom] = useState("");
  const [registeredTo, setRegisteredTo] = useState("");

  const q = query.trim().toLowerCase();
  const partnerQ = partnerQuery.trim().toLowerCase();
  const rows = registrations.filter((a) => {
    const registeredDate = a.submitted_at ? bangkokDate(a.submitted_at) : "";
    return (
      (!status || a.registration_status === status) &&
      (!category || a.divisions?.name === category) &&
      (!eligibility || (a.eligibility_result || "") === eligibility) &&
      (!payment || (a.payment_status || "") === payment) &&
      (!q || `${a.players?.name ?? ""} ${a.divisions?.name ?? ""}`.toLowerCase().includes(q)) &&
      (!partnerQ || (a.application_snapshot?.partner?.name ?? "").toLowerCase().includes(partnerQ)) &&
      (!registeredFrom || (!!registeredDate && registeredDate >= registeredFrom)) &&
      (!registeredTo || (!!registeredDate && registeredDate <= registeredTo))
    );
  });

  return (
    <>
      <div className="toolbar">
        <input aria-label="Search player or category" placeholder="Search player / category" value={query} onChange={(e) => setQuery(e.target.value)} />
        <input aria-label="Search partner" placeholder="Search partner name" value={partnerQuery} onChange={(e) => setPartnerQuery(e.target.value)} />
        <select aria-label="Filter category" value={category} onChange={(e) => setCategory(e.target.value)}><option value="">All categories</option>{Array.from(new Set(registrations.map((a) => a.divisions?.name).filter((v): v is string => Boolean(v)))).sort().map((v) => <option key={v} value={v}>{v}</option>)}</select>
        <select aria-label="Filter eligibility" value={eligibility} onChange={(e) => setEligibility(e.target.value)}><option value="">All eligibility</option>{Array.from(new Set(registrations.map((a) => a.eligibility_result).filter((v): v is string => Boolean(v)))).sort().map((v) => <option key={v} value={v}>{v}</option>)}</select>
        <select aria-label="Filter payment" value={payment} onChange={(e) => setPayment(e.target.value)}><option value="">All payment</option>{Array.from(new Set(registrations.map((a) => a.payment_status).filter((v): v is string => Boolean(v)))).sort().map((v) => <option key={v} value={v}>{v}</option>)}</select>
        <select aria-label="Filter registration status" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {REGISTRATION_STATUSES.map((s) => <option key={s}>{s}</option>)}
        </select>
        <label className="field small"><span>Registered from</span><input aria-label="Registered from" type="date" value={registeredFrom} max={registeredTo || undefined} onChange={(e) => setRegisteredFrom(e.target.value)} /></label>
        <label className="field small"><span>Registered to</span><input aria-label="Registered to" type="date" value={registeredTo} min={registeredFrom || undefined} onChange={(e) => setRegisteredTo(e.target.value)} /></label>
      </div>
      <div className="card">
        <div className="muted small">{rows.length} of {registrations.length} applications</div>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Player / Partner</th><th>Category</th><th>Registered</th><th>Eligibility</th><th>Payment</th><th>Status</th><th></th>
              </tr>
            </thead>
            <tbody>
              {rows.length ? rows.map((a) => (
                <tr key={a.registration_id}>
                  <td>
                    <b>{a.players?.name || "—"}</b>
                    <div className="muted small">{a.players?.phone || ""}</div>
                    {a.application_snapshot?.partner?.name && <div className="muted small">Partner: {a.application_snapshot.partner.name}</div>}
                  </td>
                  <td>{a.divisions?.name || "—"}</td>
                  <td>{a.submitted_at ? new Date(a.submitted_at).toLocaleString("en-GB", { timeZone: "Asia/Bangkok", dateStyle: "medium", timeStyle: "short" }) : "—"}</td>
                  <td><EligibilityBadge value={a.eligibility_result} /></td>
                  <td>{a.payment_status || "—"}</td>
                  <td><StatusBadge value={a.registration_status} /></td>
                  <td><Link className="btn secondary" href={`/admin/applications/${a.registration_id}${tournamentId ? `?t=${tournamentId}` : ""}`}><LinkPending />Review</Link></td>
                </tr>
              )) : <tr><td colSpan={7} className="empty">No applications match these filters.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
