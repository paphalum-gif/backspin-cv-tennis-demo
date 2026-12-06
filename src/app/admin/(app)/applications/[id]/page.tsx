import Link from "next/link";
import LinkPending from "@/components/LinkPending";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin/server";
import type { Registration } from "@/lib/admin/types";
import { EligibilityBadge, StatusBadge } from "../../StatusBadge";
import ReviewActions from "./ReviewActions";

type PlayerRecord = {
  player_id: string;
  name?: string | null;
  nickname?: string | null;
  phone?: string | null;
  email?: string | null;
  date_of_birth?: string | null;
  gender?: string | null;
  occupation?: string | null;
  regular_tennis_court?: string | null;
  tennis_experience_years?: number | null;
  level?: number | null;
  self_level?: number | null;
  level_method?: string | null;
  skill_profile?: unknown;
  profile_photo_path?: string | null;
  level_evidence_path?: string | null;
  [key: string]: unknown;
};

type HistoryItem = {
  player_id?: string;
  tournament_name?: string;
  tournament_year?: number;
  category_name?: string;
  format?: string;
  level?: number;
  result?: string;
  partner_name?: string;
  source_note?: string;
};

type ChampionHistoryItem = {
  champion_history_id: string;
  champion_player_id: string;
  result_status?: string | null;
  recorded_at?: string | null;
  tournaments?: { name?: string | null } | null;
  divisions?: { name?: string | null; format?: string | null; level?: number | null } | null;
};

const FIELD_LABELS: Record<string, string> = {
  name: "Full name", email: "Email", level: "Player level", phone: "Phone",
  gender: "Gender", line_id: "LINE ID", nickname: "Nickname", player_id: "Player ID",
  occupation: "Occupation", self_level: "Self-assessed level", instagram_id: "Instagram ID",
  level_method: "Level assessment method", date_of_birth: "Date of birth",
  skill_profile: "Skill assessment", level_assessed_at: "Level assessed at",
  medical_condition: "Medical condition", profile_photo_path: "Profile photo",
  level_evidence_path: "Level evidence", verification_status: "Verification status",
  regular_tennis_court: "Regular tennis court", emergency_contact_name: "Emergency contact name",
  line_profile_photo_url: "LINE profile photo", self_level_answered_at: "Self-level answered at",
  emergency_contact_phone: "Emergency contact phone", tennis_experience_years: "Tennis experience (years)",
  e1: "Eligibility question 1 (e1)", e2: "Eligibility question 2 (e2)", e3: "Eligibility question 3 (e3)",
};

function fieldLabel(key: string) {
  return FIELD_LABELS[key] || key.replace(/_/g, " ").replace(/\\b\\w/g, (letter) => letter.toUpperCase());
}

function displayValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "string" || typeof value === "number") return String(value);
  return Array.isArray(value) ? value.map(displayValue).join(", ") : "See details below";
}

function ReadableDataBlock({ title, value }: { title: string; value: unknown }) {
  const entries = value && typeof value === "object" && !Array.isArray(value)
    ? Object.entries(value as Record<string, unknown>)
    : [];
  return (
    <div className="card">
      <h2>{title}</h2>
      {entries.length ? entries.map(([key, item]) => {
        const nested = item && typeof item === "object" && !Array.isArray(item);
        return (
          <div key={key}>
            {nested ? (
              <div style={{ padding: "10px 0" }}>
                <h3 style={{ marginBottom: 8 }}>{fieldLabel(key)}</h3>
                {Object.entries(item as Record<string, unknown>).map(([childKey, childValue]) => (
                  <div className="row" key={childKey}><b>{fieldLabel(childKey)}</b><span>{displayValue(childValue)}</span></div>
                ))}
              </div>
            ) : (
              <div className="row"><b>{fieldLabel(key)}</b><span>{displayValue(item)}</span></div>
            )}
          </div>
        );
      }) : <p className="muted">No data recorded.</p>}
    </div>
  );
}

function SkillAssessment({ title, value }: { title: string; value: unknown }) {
  const entries = value && typeof value === "object" && !Array.isArray(value)
    ? Object.entries(value as Record<string, unknown>)
    : [];
  return (
    <div className="card">
      <h2>{title}</h2>
      {entries.length ? (
        <div>
          {entries.map(([skill, answer]) => (
            <div className="row" key={skill}>
              <b>{skill}</b>
              <span>{typeof answer === "string" || typeof answer === "number" ? String(answer) : JSON.stringify(answer)}</span>
            </div>
          ))}
        </div>
      ) : <p className="muted">No skill assessment recorded.</p>}
    </div>
  );
}

function PlayerDetails({ title, player }: { title: string; player: PlayerRecord | null }) {
  if (!player) return <div className="card"><h2>{title}</h2><p className="muted">Player profile not linked.</p></div>;
  return (
    <>
      <div className="card">
        <h2>{title}</h2>
        <div className="row"><b>Name</b><span>{player.name || "—"} {player.nickname ? `(${player.nickname})` : ""}</span></div>
        <div className="row"><b>Phone</b><span>{player.phone || "—"}</span></div>
        <div className="row"><b>Email</b><span>{player.email || "—"}</span></div>
        <div className="row"><b>Date of birth</b><span>{player.date_of_birth || "—"}</span></div>
        <div className="row"><b>Gender</b><span>{player.gender || "—"}</span></div>
        <div className="row"><b>Occupation</b><span>{player.occupation || "—"}</span></div>
        <div className="row"><b>Regular tennis court</b><span>{player.regular_tennis_court || "—"}</span></div>
        <div className="row"><b>Tennis experience</b><span>{player.tennis_experience_years ?? "—"}</span></div>
        <div className="row"><b>Current level</b><span>{player.level ?? "—"} {player.level_method ? `· ${player.level_method}` : ""}</span></div>
        <div className="row"><b>Self-assessed level</b><span>{player.self_level ?? "—"}</span></div>
      </div>
      <SkillAssessment title={`${title} · Skill Assessment`} value={player.skill_profile} />
    </>
  );
}

export default async function ReviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ t?: string }>;
}) {
  const [{ id }, { t }] = await Promise.all([params, searchParams]);
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase
    .from("registrations")
    .select("*,players(*),divisions(name,format,level,fee)")
    .eq("registration_id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data) notFound();
  const a = data as unknown as Registration & { players: PlayerRecord | null };
  const mainPlayer = a.players;
  const partnerId = a.application_snapshot?.partner?.player_id;
  const [partnerResult, slip, externalResult, championResult] = await Promise.all([
    partnerId ? supabase.from("players").select("*").eq("player_id", partnerId).maybeSingle() : Promise.resolve({ data: null, error: null }),
    supabase.from("payment_submissions").select("slip_storage_path,slip_reference,uploaded_at,payment_status,verified_at").eq("registration_id", id).order("uploaded_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("external_tournament_history").select("*").in("player_id", [mainPlayer?.player_id, partnerId].filter(Boolean) as string[]).order("tournament_year", { ascending: false }),
    supabase.from("champion_history").select("*,tournaments(name),divisions(name,format,level)").in("champion_player_id", [mainPlayer?.player_id, partnerId].filter(Boolean) as string[]).order("recorded_at", { ascending: false }),
  ]);
  if (partnerResult.error) throw partnerResult.error;
  if (slip.error) throw slip.error;
  if (externalResult.error) throw externalResult.error;
  if (championResult.error) throw championResult.error;
  const partner = partnerResult.data as PlayerRecord | null;
  const slipPath = slip.data?.slip_storage_path as string | undefined;
  const slipUrl = slipPath ? (await supabase.storage.from("payment-slips").createSignedUrl(slipPath, 600)).data?.signedUrl : null;
  const externalHistory = (externalResult.data || []) as HistoryItem[];
  const champions = (championResult.data || []) as ChampionHistoryItem[];
  const back = a.registration_status === "WAITING_LIST" ? "/admin/waiting" : "/admin/applications";
  const backHref = `${back}?t=${t ?? a.tournament_id}`;

  return (
    <>
      <div className="top">
        <div><h1>Application Review</h1><div className="muted">Full player profile, skill, champion history and payment review</div></div>
        <Link className="btn ghost" href={backHref}><LinkPending />Back</Link>
      </div>
      <div className="detail">
        <div>
          <div className="card">
            <h2>Registration</h2>
            <div className="row"><b>Category</b><span>{a.divisions?.name || "—"} · {a.divisions?.format || "—"}</span></div>
            <div className="row"><b>Category level</b><span>{a.divisions?.level ?? "—"}</span></div>
            <div className="row"><b>Fee</b><span>{a.divisions?.fee ?? "—"}</span></div>
            <div className="row"><b>Registered</b><span>{a.submitted_at ? new Date(a.submitted_at).toLocaleString("en-GB", { timeZone: "Asia/Bangkok", dateStyle: "medium", timeStyle: "short" }) : "—"}</span></div>
            <div className="row"><b>Status</b><span className="status-value"><StatusBadge value={a.registration_status} /></span></div>
            <div className="row"><b>Payment</b><span>{a.payment_status || "—"}</span></div>
            <div className="row"><b>Preferred date</b><span>{a.application_snapshot?.preferred_competition_date_label || a.application_snapshot?.preferred_competition_date || "—"}</span></div>
            {a.reject_reason && <div className="row"><b>Reject reason</b><span>{a.reject_reason}</span></div>}
          </div>
          <PlayerDetails title="Player 1 · Applicant" player={mainPlayer} />
          {a.divisions?.format === "DOUBLES" && <PlayerDetails title="Player 2 · Doubles partner" player={partner} />}
          <div className="card">
            <h2>Eligibility</h2>
            <EligibilityBadge value={a.eligibility_result} />
            <p className="muted">{a.eligibility_reason || "—"}</p>
          </div>
          <SkillAssessment
            title="Skill Assessment · Registration"
            value={a.skill_assessment ?? mainPlayer?.skill_profile ?? a.profile_snapshot?.skill_profile}
          />
          <ReadableDataBlock title="Eligibility answers" value={a.eligibility_answers} />
          <ReadableDataBlock title="Profile snapshot at registration" value={a.profile_snapshot} />
          <div className="card">
            <h2>External Tournament History · All Players</h2>
            {externalHistory.length ? (
              <div className="table-wrap"><table className="table">
                <thead><tr><th>Player</th><th>Tournament</th><th>Year</th><th>Category</th><th>Format</th><th>Level</th><th>Result</th><th>Partner</th></tr></thead>
                <tbody>{externalHistory.map((h, i) => <tr key={i}>
                  <td>{h.player_id === partnerId ? partner?.name : mainPlayer?.name}</td><td>{h.tournament_name || "—"}</td><td>{h.tournament_year ?? "—"}</td><td>{h.category_name || "—"}</td><td>{h.format || "—"}</td><td>{h.level ?? "—"}</td><td>{h.result || "—"}</td><td>{h.partner_name || "—"}</td>
                </tr>)}</tbody>
              </table></div>
            ) : <p className="muted">No external tournament history for the registered player(s).</p>}
          </div>
          <div className="card">
            <h2>Champion History · All Players</h2>
            {champions.length ? (
              <div className="table-wrap"><table className="table">
                <thead><tr><th>Player</th><th>Tournament</th><th>Category</th><th>Format</th><th>Level</th><th>Result</th><th>Recorded</th></tr></thead>
                <tbody>{champions.map((h) => <tr key={h.champion_history_id}>
                  <td>{h.champion_player_id === partnerId ? partner?.name : mainPlayer?.name}</td><td>{h.tournaments?.name || "—"}</td><td>{h.divisions?.name || "—"}</td><td>{h.divisions?.format || "—"}</td><td>{h.divisions?.level ?? "—"}</td><td>{h.result_status || "Champion"}</td><td>{h.recorded_at ? new Date(h.recorded_at).toLocaleDateString("en-GB", { timeZone: "Asia/Bangkok" }) : "—"}</td>
                </tr>)}</tbody>
              </table></div>
            ) : <p className="muted">No champion history recorded for the registered player(s).</p>}
          </div>
        </div>
        <div>
          <div className="card">
            <h2>Payment</h2>
            <div className="notice">{a.payment_status === "PAID" ? "Payment slip uploaded · automatically confirmed." : a.payment_status || "No payment slip submitted."}</div>
            {slipUrl && <a href={slipUrl} target="_blank" rel="noreferrer">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="slip" src={slipUrl} alt="Payment slip" />
            </a>}
            {slip.data?.slip_reference && <p className="muted small">Reference: {slip.data.slip_reference as string}</p>}
            {slip.data?.uploaded_at && <p className="muted small">Uploaded: {new Date(String(slip.data.uploaded_at)).toLocaleString("en-GB", { timeZone: "Asia/Bangkok" })}</p>}
          </div>
          <ReviewActions registration={a} backHref={backHref} />
        </div>
      </div>
    </>
  );
}
