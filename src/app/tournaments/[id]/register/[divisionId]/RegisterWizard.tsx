"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { Player } from "@/lib/players";
import type { Tournament } from "@/lib/admin/types";
import { money } from "@/lib/admin/types";
import { SKILLS, experienceLabel } from "@/lib/profile-options";
import { DEFAULT_RULES, type DivisionWithCount } from "@/lib/tournaments";

export type HistoryRow = {
  external_history_id: string;
  tournament_name: string;
  category_name: string | null;
  tournament_year: number | null;
  format: "SINGLES" | "DOUBLES";
  level: number | null;
  result: string | null;
};

const QUESTIONS = [
  { key: "e1", text: "Are you currently, or have you ever been, a tennis coach?" },
  { key: "e2", text: "Have you ever represented your country, region, province, or university in tennis competitions?" },
  { key: "e3", text: "Have you ever won a championship in any other tennis tournament?" },
];

const TZ = "Asia/Bangkok";
const ANY_DATE = "ANY";
const ANY_DATE_LABEL = "Any date (Admin will assign)";
type Step = "details" | "eligibility" | "titles" | "review";
const STEPS: Step[] = ["details", "eligibility", "titles", "review"];

/** Every calendar day (Bangkok time) from tournament start to end, inclusive. */
function tournamentDays(startIso: string, endIso: string) {
  const ymd = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d); // YYYY-MM-DD
  const days: { value: string; label: string }[] = [];
  const end = ymd(new Date(endIso));
  let cursor = new Date(`${ymd(new Date(startIso))}T12:00:00+07:00`);
  for (let i = 0; i < 31; i++) {
    const value = ymd(cursor);
    days.push({
      value,
      label: cursor.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short", year: "numeric", timeZone: TZ }),
    });
    if (value >= end) break;
    cursor = new Date(cursor.getTime() + 86_400_000);
  }
  return days;
}

/** "Men's Doubles 4.0" -> DOUBLES / 4.0, so champion titles feed the eligibility check. */
function parseCategory(text: string) {
  const format = /double|mixed|คู่/i.test(text) ? "DOUBLES" : "SINGLES";
  const m = text.match(/(\d{1,2}(?:\.\d)?)/);
  const level = m ? Number(m[1]) : null;
  return { format, level: level !== null && level >= 1 && level <= 10 ? level : null } as const;
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

export default function RegisterWizard({
  tournament,
  division,
  player,
  initialHistory,
  photoUrl,
}: {
  tournament: Tournament;
  division: DivisionWithCount;
  player: Player;
  initialHistory: HistoryRow[];
  photoUrl: string | null;
}) {
  const router = useRouter();
  const doubles = division.format === "DOUBLES";
  const full = division.active_count >= division.capacity;
  const days = useMemo(() => tournamentDays(tournament.start_at, tournament.end_at), [tournament.start_at, tournament.end_at]);

  const [step, setStep] = useState<Step>("details");
  const idx = STEPS.indexOf(step);
  const go = (s: Step) => {
    setError(null);
    setStep(s);
    window.scrollTo(0, 0);
  };

  const [preferredDate, setPreferredDate] = useState("");
  const [ackQualifications, setAckQualifications] = useState(false);
  const [ackRules, setAckRules] = useState(false);
  const [partner, setPartner] = useState({ name: "", phone: "", email: "" });
  const [answers, setAnswers] = useState<Record<string, string>>({ e1: "no", e2: "no", e3: "no" });
  const [titles, setTitles] = useState<HistoryRow[]>(initialHistory);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState({ name: "", category: "", year: "" });
  const [consent, setConsent] = useState({ pdpa: false, photo_video: false, marketing: false, accuracy: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const savedSkills = (player.skill_profile as Record<string, string> | null) ?? {};
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  const dateLabel =
    preferredDate === ANY_DATE ? ANY_DATE_LABEL : days.find((d) => d.value === preferredDate)?.label ?? "—";

  function nextFromDetails() {
    if (!preferredDate) return setError("Please choose your preferred competition date.");
    if (!ackQualifications || !ackRules) return setError("Please review and accept the qualifications and rules before continuing.");
    go("eligibility");
  }

  function nextFromEligibility() {
    if (doubles && !partner.name.trim()) return setError("Please enter your doubles partner's name.");
    go("titles");
  }

  function nextFromTitles() {
    if (answers.e3 === "yes" && titles.length === 0) {
      return setError("You answered that you have won a championship. Please add it before continuing.");
    }
    go("review");
  }

  async function addTitle() {
    const name = draft.name.trim();
    const category = draft.category.trim();
    const year = Number(draft.year);
    if (!name || !category || !draft.year) return setError("Please enter tournament, category and year.");
    if (!Number.isInteger(year) || year < 1950 || year > new Date().getFullYear()) return setError("Please enter a valid year.");
    const { format, level } = parseCategory(category);
    setBusy(true);
    setError(null);
    const { data, error } = await createClient()
      .from("external_tournament_history")
      .insert({
        player_id: player.player_id,
        tournament_name: name,
        category_name: category,
        tournament_year: year,
        format,
        level,
        result: "Champion",
      })
      .select("external_history_id,tournament_name,category_name,tournament_year,format,level,result")
      .single();
    setBusy(false);
    if (error) return setError(`Could not save. ${error.message}`);
    setTitles((t) => [data as HistoryRow, ...t]);
    setDraft({ name: "", category: "", year: "" });
    setAdding(false);
  }

  async function removeTitle(id: string) {
    setBusy(true);
    const { error } = await createClient().from("external_tournament_history").delete().eq("external_history_id", id);
    setBusy(false);
    if (error) return setError(`Could not remove. ${error.message}`);
    setTitles((t) => t.filter((x) => x.external_history_id !== id));
  }

  async function submit() {
    if (!consent.pdpa || !consent.photo_video || !consent.accuracy) {
      return setError("Please accept the required consents and confirm your information.");
    }
    setBusy(true);
    setError(null);
    const { data, error } = await createClient().rpc("submit_registration", {
      p_division_id: division.division_id,
      p_partner: doubles ? partner : null,
      p_application: {
        preferred_competition_date: preferredDate,
        preferred_competition_date_label: dateLabel,
        acknowledged_qualifications: ackQualifications,
        acknowledged_rules: ackRules,
      },
      p_eligibility_answers: answers,
      p_skill_assessment: savedSkills,
      p_consents: consent,
      p_language: "EN",
    });
    if (error) {
      setError(`Could not submit registration. ${error.message}`);
      setBusy(false);
      return;
    }
    const reg = data as { registration_id: string; registration_status: string };
    router.replace(
      reg.registration_status === "PAYMENT_REQUIRED" ? `/applications/${reg.registration_id}/pay` : `/applications/${reg.registration_id}?new=1`,
    );
    router.refresh();
  }

  const Header = ({ eyebrow, title, sub }: { eyebrow: string; title: string; sub: string }) => (
    <>
      <div className="card wide" style={{ marginTop: 0 }}>
        <div className="eyebrow">SELECTED CATEGORY</div>
        <h2 style={{ margin: "6px 0" }}>{division.name}</h2>
        <p className="muted" style={{ margin: 0 }}>
          {doubles ? "Doubles" : "Singles"} · Level {Number(division.level).toFixed(1)} · {money(division.fee)}
          {doubles ? " / pair" : ""} · {tournament.name}
        </p>
        {full && <div className="notice yellow">This category is full. Your application will join the waiting list.</div>}
      </div>
      <div style={{ marginTop: 20 }}>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        <p className="muted">{sub}</p>
      </div>
      <div className="stepper">
        {STEPS.map((s, i) => (
          <span key={s} className={i <= idx ? "on" : ""} />
        ))}
      </div>
    </>
  );

  const Actions = ({ onNext, label = "Continue", back }: { onNext: () => void; label?: string; back?: Step }) => (
    <>
      {error && <div className="notice red">{error}</div>}
      <div className="actions">
        {back ? (
          <button className="btn secondary" type="button" onClick={() => go(back)} disabled={busy}>
            Back
          </button>
        ) : (
          <Link className="btn secondary" href={`/tournaments/${tournament.tournament_id}`}>
            Back
          </Link>
        )}
        <button className="btn" type="button" onClick={onNext} disabled={busy}>
          {busy ? "Please wait…" : label}
        </button>
      </div>
    </>
  );

  const ProfileCard = () => (
    <div className="profile-card">
      {photoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="avatar" src={photoUrl} alt="" />
      ) : (
        <div className="avatar">{initials(str(player.name))}</div>
      )}
      <div>
        <b>{str(player.name)}</b>
        <div className="muted">
          {[str(player.email), str(player.phone), experienceLabel(player.tennis_experience_years as number | null)]
            .filter(Boolean)
            .join(" · ")}
        </div>
      </div>
    </div>
  );

  /* ---------- Register 1: details, date, qualifications, rules ---------- */
  if (step === "details")
    return (
      <>
        <Header eyebrow="REGISTRATION · STEP 1 OF 4" title="Registration Details" sub="Your Backspin Profile details will be used for this tournament registration." />
        <div className="card wide">
          <ProfileCard />
          <div className="notice">
            If you need to change reusable profile information, go to <Link href="/profile">My Profile</Link>. The tournament application
            stores a snapshot at submission.
          </div>
          <h2>Preferred Competition Date</h2>
          <label className="field">
            <span>Date *</span>
            <select value={preferredDate} onChange={(e) => setPreferredDate(e.target.value)}>
              <option value="">Select a date</option>
              {days.map((d) => (
                <option key={d.value} value={d.value}>
                  {d.label}
                </option>
              ))}
              <option value={ANY_DATE}>{ANY_DATE_LABEL}</option>
            </select>
          </label>
          <p className="small muted">Preference is not guaranteed.</p>
        </div>
        <div className="card wide">
          <div className="eyebrow">REGISTRATION · REQUIREMENTS</div>
          <h2 style={{ marginTop: 6 }}>Applicant Qualifications *</h2>
          <div className="legal">
            The Backspin Tournament is open exclusively to amateur tennis players. Applicants must:{"\n"}
            • Not have represented a country, region, province, university or institution in official tennis competition.{"\n"}
            • Not be, or have been, a tennis coach (licensed or not).{"\n"}
            • Not be a professional player or hold a Lawn Tennis Association of Thailand ranking.{"\n"}
            • If a former junior player, not have competed in the 16-and-over age group.{"\n"}
            • If under 18, have parental consent and supervision throughout the event.{"\n\n"}
            Previous Backspin champions may not enter the same discipline and level they won. Singles and Doubles are separate disciplines.
            The organizer may cancel any application that does not meet these requirements; no refund is given if this is found after
            play begins.
          </div>
          <label className="choice">
            <input type="checkbox" checked={ackQualifications} onChange={(e) => setAckQualifications(e.target.checked)} />
            I have read and understood the applicant qualifications.
          </label>
        </div>
        <div className="card wide">
          <h2 style={{ marginTop: 0 }}>Rules &amp; Regulations *</h2>
          <div className="legal">{tournament.rules_en || DEFAULT_RULES}</div>
          <label className="choice">
            <input type="checkbox" checked={ackRules} onChange={(e) => setAckRules(e.target.checked)} />
            I have read and understood the tournament rules.
          </label>
          <Actions onNext={nextFromDetails} />
        </div>
      </>
    );

  /* ---------- Register 2: eligibility (+ partner) ---------- */
  if (step === "eligibility")
    return (
      <>
        <Header eyebrow="REGISTRATION · STEP 2 OF 4" title="Eligibility" sub="Answer all eligibility questions. Admin validates the application." />
        {doubles && (
          <div className="card wide">
            <h2 style={{ marginTop: 0 }}>Doubles Partner</h2>
            <div className="notice">A partner change may be flagged YELLOW for Admin validation.</div>
            <div className="grid" style={{ marginTop: 14 }}>
              <label className="field">
                <span>Partner name *</span>
                <input value={partner.name} onChange={(e) => setPartner({ ...partner, name: e.target.value })} />
              </label>
              <label className="field">
                <span>Partner phone</span>
                <input type="tel" value={partner.phone} onChange={(e) => setPartner({ ...partner, phone: e.target.value })} />
              </label>
              <label className="field">
                <span>Partner email</span>
                <input type="email" value={partner.email} onChange={(e) => setPartner({ ...partner, email: e.target.value })} />
              </label>
            </div>
          </div>
        )}
        <div className="card wide">
          {QUESTIONS.map((q, i) => (
            <div className="question" key={q.key}>
              <b>
                {i + 1}. {q.text}
              </b>
              <div className="opts">
                {["no", "yes"].map((v) => (
                  <label key={v}>
                    <input type="radio" name={q.key} checked={answers[q.key] === v} onChange={() => setAnswers({ ...answers, [q.key]: v })} />{" "}
                    {v === "yes" ? "Yes" : "No"}
                  </label>
                ))}
              </div>
            </div>
          ))}
          <div className="notice yellow">RED blocks registration. YELLOW allows registration but requires Admin validation.</div>
          <Actions onNext={nextFromEligibility} back="details" />
        </div>
      </>
    );

  /* ---------- Register 3: championship titles ---------- */
  if (step === "titles")
    return (
      <>
        <Header
          eyebrow="REGISTRATION · STEP 3 OF 4"
          title="Championship History"
          sub="Add tournaments you have won. Titles are saved to your profile and used for the eligibility check."
        />
        <div className="card wide">
          <div className="notice">Backspin titles are recorded by Admin. Add titles from other tournaments here.</div>
          {titles.length > 0 && (
            <div className="title-list">
              {titles.map((h) => (
                <div className="title-row" key={h.external_history_id}>
                  <div>
                    <b>{h.tournament_name}</b>
                    <div className="muted small">
                      {h.category_name || `${h.format} ${h.level ?? ""}`} · {h.tournament_year ?? "—"}
                    </div>
                  </div>
                  <button className="btn secondary" type="button" disabled={busy} onClick={() => removeTitle(h.external_history_id)}>
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
          {titles.length === 0 && !adding && (
            <div className="empty-state">
              <b>No championship titles added</b>
              <p className="small muted">If you have never won a tournament, you can continue.</p>
            </div>
          )}
          {adding ? (
            <div className="add-box">
              <div className="grid">
                <label className="field">
                  <span>Tournament *</span>
                  <input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="e.g. Bangkok Open" />
                </label>
                <label className="field">
                  <span>Category *</span>
                  <input value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })} placeholder="e.g. Men's Singles 3.5" />
                </label>
                <label className="field">
                  <span>Year *</span>
                  <input inputMode="numeric" maxLength={4} value={draft.year} onChange={(e) => setDraft({ ...draft, year: e.target.value.replace(/\D/g, "") })} placeholder="2025" />
                </label>
              </div>
              <div className="inline-actions">
                <button className="btn" type="button" onClick={addTitle} disabled={busy}>
                  Save Title
                </button>
                <button className="btn secondary" type="button" onClick={() => setAdding(false)} disabled={busy}>
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button className="btn secondary" type="button" onClick={() => setAdding(true)}>
              + Add Championship
            </button>
          )}
          <Actions onNext={nextFromTitles} back="eligibility" label="Review Application" />
        </div>
      </>
    );

  /* ---------- Review + consent + submit ---------- */
  const check = (key: keyof typeof consent, title: string, body: string) => (
    <label className="choice">
      <input type="checkbox" checked={consent[key]} onChange={(e) => setConsent({ ...consent, [key]: e.target.checked })} />
      <span>
        <b>{title}</b>
        <small>{body}</small>
      </span>
    </label>
  );

  return (
    <>
      <Header eyebrow="FINAL REVIEW" title="Review before submitting" sub="Submitted applications cannot be edited." />
      <div className="card wide">
        <h2 style={{ marginTop: 0 }}>Player Profile</h2>
        <ProfileCard />
        <div className="kv"><span>Name</span><span>{str(player.name)}{player.nickname ? ` (${str(player.nickname)})` : ""}</span></div>
        <div className="kv"><span>Phone</span><span>{str(player.phone) || "—"}</span></div>
        <div className="kv"><span>Email</span><span>{str(player.email) || "—"}</span></div>
        <div className="kv"><span>Date of birth</span><span>{str(player.date_of_birth) || "—"}</span></div>
        <div className="kv"><span>Gender</span><span>{str(player.gender) || "—"}</span></div>
        <div className="kv"><span>Tennis experience</span><span>{experienceLabel(player.tennis_experience_years as number | null)}</span></div>
        <div className="kv"><span>Regular court</span><span>{str(player.regular_tennis_court) || "—"}</span></div>
        <div className="kv"><span>Emergency contact</span><span>{[str(player.emergency_contact_name), str(player.emergency_contact_phone)].filter(Boolean).join(" · ") || "—"}</span></div>
        <div className="kv"><span>Skills</span><span>{SKILLS.map((s) => savedSkills[s.key] || s.default).join(" · ")}</span></div>
        <p className="small muted">
          Wrong details? Update <Link href="/profile">My Profile</Link> first; your answers here will need to be entered again.
        </p>
      </div>
      <div className="card wide">
        <h2 style={{ marginTop: 0 }}>Application</h2>
        <div className="kv"><span>Category</span><span>{division.name}</span></div>
        <div className="kv"><span>Fee</span><span>{money(division.fee)}{doubles ? " / pair" : ""}</span></div>
        <div className="kv"><span>Preferred date</span><span>{dateLabel}</span></div>
        {doubles && <div className="kv"><span>Partner</span><span>{partner.name}{partner.phone ? ` · ${partner.phone}` : ""}</span></div>}
        <div className="kv">
          <span>Eligibility answers</span>
          <span>{QUESTIONS.map((q, i) => `${i + 1}: ${answers[q.key] === "yes" ? "Yes" : "No"}`).join(" · ")}</span>
        </div>
        <div className="kv">
          <span>Championship titles</span>
          <span>{titles.length ? titles.map((h) => `${h.tournament_name} ${h.category_name ?? ""} ${h.tournament_year ?? ""}`.trim()).join(", ") : "None"}</span>
        </div>
        <p className="small muted">Eligibility (RED / YELLOW) and capacity are checked when you submit.</p>
      </div>
      <div className="card wide">
        <h2 style={{ marginTop: 0 }}>Final Consent &amp; Confirmation</h2>
        {check("pdpa", "Personal Data Protection Notice *", "I consent to the Organizer collecting, using, and processing my personal data for tournament registration, eligibility verification, communication, event administration, and result announcements.")}
        {check("photo_video", "Photo & Video Consent *", "I consent to the Organizer or its authorized representatives photographing, filming, and recording my image, video, and voice during the tournament and related activities, and using such content for public relations, marketing, social media, websites, printed materials, or other media of the Organizer without any compensation.")}
        {check("marketing", "Marketing Consent (optional)", "I consent to the Organizer using my contact information to send news, activity updates, promotions, and marketing communications related to future tournaments or other activities.")}
        {check("accuracy", "Registration Confirmation *", "I confirm that the information submitted is accurate and I understand the tournament rules, eligibility requirements, and organizer's final decision.")}
        <Actions onNext={submit} back="titles" label="Submit Registration" />
      </div>
    </>
  );
}
