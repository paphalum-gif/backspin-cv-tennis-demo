"use client";

import { useEffect, useMemo, useState } from "react";
import Spinner from "@/components/Spinner";
import LinkPending from "@/components/LinkPending";
import RequiredLabel from "@/components/RequiredLabel";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { Player } from "@/lib/players";
import type { Tournament } from "@/lib/admin/types";
import { money } from "@/lib/admin/types";
import { CHAMPION_CATEGORIES, SKILLS, experienceLabel, findChampionCategory } from "@/lib/profile-options";
import { type DivisionWithCount } from "@/lib/tournaments";
import Qualifications from "@/components/Qualifications";
import RuleAndRegulations from "@/components/RuleAndRegulations";
import { dateLocale, dict, opt, reasonText, type Lang } from "@/lib/i18n";

export type HistoryRow = {
  external_history_id: string;
  tournament_name: string;
  category_name: string | null;
  tournament_year: number | null;
  format: "SINGLES" | "DOUBLES";
  level: number | null;
  result: string | null;
};

const QUESTION_KEYS = ["e1", "e2", "e3"];

const TZ = "Asia/Bangkok";
const ANY_DATE = "ANY";
type Step = "details" | "eligibility" | "titles" | "review";
const STEPS: Step[] = ["details", "eligibility", "titles", "review"];

/** Every calendar day (Bangkok time) from tournament start to end, inclusive. */
function tournamentDays(startIso: string, endIso: string, lang: Lang) {
  const ymd = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d); // YYYY-MM-DD
  const days: { value: string; label: string }[] = [];
  const end = ymd(new Date(endIso));
  let cursor = new Date(`${ymd(new Date(startIso))}T12:00:00+07:00`);
  for (let i = 0; i < 31; i++) {
    const value = ymd(cursor);
    days.push({
      value,
      label: cursor.toLocaleDateString(dateLocale(lang), { weekday: "long", day: "numeric", month: "short", year: "numeric", timeZone: TZ }),
    });
    if (value >= end) break;
    cursor = new Date(cursor.getTime() + 86_400_000);
  }
  return days;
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
  lang,
}: {
  tournament: Tournament;
  division: DivisionWithCount;
  player: Player;
  initialHistory: HistoryRow[];
  photoUrl: string | null;
  lang: Lang;
}) {
  const t = dict(lang);
  const tx = t.register;
  const router = useRouter();
  const doubles = division.format === "DOUBLES";
  const full = division.active_count >= division.capacity;
  const days = useMemo(() => tournamentDays(tournament.start_at, tournament.end_at, lang), [tournament.start_at, tournament.end_at, lang]);

  const [step, setStep] = useState<Step>("details");
  const go = (s: Step) => {
    setError(null);
    setStep(s);
    window.scrollTo(0, 0);
  };

  const [preferredDate, setPreferredDate] = useState(ANY_DATE);
  const [ackQualifications, setAckQualifications] = useState(false);
  const [ackRules, setAckRules] = useState(false);
  const [partner, setPartner] = useState({ player_id: "", name: "", phone: "", level: "" });
  const [partnerNameQuery, setPartnerNameQuery] = useState("");
  const [partnerPhoneQuery, setPartnerPhoneQuery] = useState("");
  const [partnerSuggestions, setPartnerSuggestions] = useState<
    { player_id: string; name: string; phone: string | null; level: number | null }[]
  >([]);
  const [partnerSearchBusy, setPartnerSearchBusy] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string>>({ e1: "no", e2: "no", e3: "no" });
  const [titles, setTitles] = useState<HistoryRow[]>(initialHistory);
  // Championship History is only shown when the player says they have won a championship (question 3).
  const hasTitles = answers.e3 === "yes";
  const steps = hasTitles ? STEPS : STEPS.filter((x) => x !== "titles");
  const idx = steps.indexOf(step);
  const stepLabel = tx.step(idx + 1, steps.length);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState({ name: "", category: "", year: "" });
  const [consent, setConsent] = useState({ pdpa: false, photo_video: false, marketing: false, accuracy: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const savedSkills = (player.skill_profile as Record<string, string> | null) ?? {};
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  const dateLabel =
    preferredDate === ANY_DATE ? tx.anyDate : days.find((d) => d.value === preferredDate)?.label ?? "—";

  function nextFromDetails() {
    if (!preferredDate) return setError(tx.errDate);
    if (!ackQualifications || !ackRules) return setError(tx.errAck);
    go("eligibility");
  }

  useEffect(() => {
    const query = partnerNameQuery.trim() || partnerPhoneQuery.trim();
    setPartnerSuggestions([]);
    if (!doubles || partner.player_id || query.length < 2) {
      setPartnerSearchBusy(false);
      return;
    }
    let cancelled = false;
    setPartnerSearchBusy(true);
    const timer = window.setTimeout(async () => {
      const { data, error } = await createClient().rpc("search_partner_players", { p_query: query });
      if (!cancelled) {
        setPartnerSuggestions(error ? [] : ((data || []) as { player_id: string; name: string; phone: string | null; level: number | null }[]));
        setPartnerSearchBusy(false);
      }
    }, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [doubles, partner.player_id, partnerNameQuery, partnerPhoneQuery]);

  function selectPartner(p: { player_id: string; name: string; phone: string | null; level: number | null }) {
    setPartner({
      player_id: p.player_id,
      name: p.name,
      phone: p.phone || "",
      level: p.level === null || p.level === undefined ? "" : Number(p.level).toFixed(1),
    });
    setPartnerNameQuery(p.name);
    setPartnerPhoneQuery(p.phone || "");
    setPartnerSuggestions([]);
    setError(null);
  }

  function nextFromEligibility() {
    if (doubles && !partner.player_id) return setError(tx.errPartner);
    if (doubles && !partner.phone) return setError(tx.errPartnerPhone);
    if (doubles && !partner.level) return setError(tx.errPartnerLevel);
    if (hasTitles) go("titles");
    else void toReview();
  }

  async function nextFromTitles() {
    if (titles.length === 0) return setError(tx.errE3);
    await toReview();
  }

  /** Re-check eligibility (titles may have changed it) before showing the review. */
  async function toReview() {
    setBusy(true);
    const { data } = await createClient().rpc("my_eligibility", { p_tournament_id: tournament.tournament_id });
    setBusy(false);
    const mine = ((data || []) as { division_id: string; result: string; reason: string }[]).find(
      (r) => r.division_id === division.division_id,
    );
    if (mine?.result === "RED") return setError(reasonText(lang, mine.reason));
    go("review");
  }

  async function addTitle() {
    const name = draft.name.trim();
    const category = findChampionCategory(draft.category);
    const year = Number(draft.year);
    if (!name || !category || !draft.year) return setError(tx.errTitleFields);
    if (!Number.isInteger(year) || year < 1950 || year > new Date().getFullYear()) return setError(tx.errYear);
    setBusy(true);
    setError(null);
    const { data, error } = await createClient()
      .from("external_tournament_history")
      .insert({
        player_id: player.player_id,
        tournament_name: name,
        category_name: category.name,
        tournament_year: year,
        format: category.format,
        level: category.level,
        result: "Champion",
      })
      .select("external_history_id,tournament_name,category_name,tournament_year,format,level,result")
      .single();
    setBusy(false);
    if (error) return setError(`${tx.errSave} ${error.message}`);
    setTitles((list) => [data as HistoryRow, ...list]);
    setDraft({ name: "", category: "", year: "" });
    setAdding(false);
  }

  async function removeTitle(id: string) {
    setBusy(true);
    const { error } = await createClient().from("external_tournament_history").delete().eq("external_history_id", id);
    setBusy(false);
    if (error) return setError(`${tx.errRemove} ${error.message}`);
    setTitles((list) => list.filter((x) => x.external_history_id !== id));
  }

  async function submit() {
    if (!consent.pdpa || !consent.photo_video || !consent.accuracy) {
      return setError(tx.errConsent);
    }
    setBusy(true);
    setError(null);
    const { data, error } = await createClient().rpc("submit_registration", {
      p_division_id: division.division_id,
      p_partner: doubles ? partner : null,
      p_application: {
        preferred_competition_date: preferredDate,
        // Admin reads this label, so keep it in English.
        preferred_competition_date_label:
          preferredDate === ANY_DATE
            ? dict("en").register.anyDate
            : tournamentDays(tournament.start_at, tournament.end_at, "en").find((d) => d.value === preferredDate)?.label ?? preferredDate,
        acknowledged_qualifications: ackQualifications,
        acknowledged_rules: ackRules,
      },
      p_eligibility_answers: answers,
      p_skill_assessment: savedSkills,
      p_consents: consent,
      p_language: lang === "th" ? "TH" : "EN",
    });
    if (error) {
      const msg = error.message.replace(/^Not eligible: /, "");
      setError(msg !== error.message ? reasonText(lang, msg) : `${tx.errSubmit} ${reasonText(lang, error.message)}`);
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
        <div className="eyebrow">{tx.selectedCategory}</div>
        <h2 style={{ margin: "6px 0" }}>{division.name}</h2>
        <p className="muted" style={{ margin: 0 }}>
          {doubles ? t.common.doubles : t.common.singles} · {t.common.level} {Number(division.level).toFixed(1)} · {money(division.fee)}
          {doubles ? t.common.perPair : ""} · {tournament.name}
        </p>
        {full && <div className="notice yellow">{tx.fullNotice}</div>}
      </div>
      <div style={{ marginTop: 20 }}>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        <p className="muted">{sub}</p>
      </div>
      <div className="stepper">
        {steps.map((s, i) => (
          <span key={s} className={i <= idx ? "on" : ""} />
        ))}
      </div>
    </>
  );

  const Actions = ({ onNext, label = t.common.continue, back }: { onNext: () => void; label?: string; back?: Step }) => (
    <>
      {error && <div className="notice red">{error}</div>}
      <div className="actions">
        {back ? (
          <button className="btn secondary" type="button" onClick={() => go(back)} disabled={busy}>
            {t.common.back}
          </button>
        ) : (
          <Link className="btn secondary" href={`/tournaments/${tournament.tournament_id}`}><LinkPending />
            {t.common.back}
          </Link>
        )}
        <button className="btn" type="button" onClick={onNext} disabled={busy}>
          {busy ? <><Spinner />{t.common.pleaseWait}</> : label}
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
          {[str(player.email), str(player.phone), opt(lang, experienceLabel(player.tennis_experience_years as number | null))]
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
        <Header eyebrow={stepLabel} title={tx.detailsTitle} sub={tx.detailsDesc} />
        <div className="card wide">
          <ProfileCard />
          <div className="notice">
            {tx.profileNotice1} <Link href="/profile">{t.shell.profile}</Link>. {tx.profileNotice2}
          </div>
          <h2>{tx.preferredDate}</h2>
          <label className="field">
            <span><RequiredLabel text={tx.date} /></span>
            <select value={preferredDate} onChange={(e) => setPreferredDate(e.target.value)}>
              <option value={ANY_DATE}>{tx.anyDate}</option>
              {days.map((d) => (
                <option key={d.value} value={d.value}>
                  {d.label}
                </option>
              ))}
            </select>
          </label>
          <p className="small muted">{tx.notGuaranteed}</p>
        </div>
        <div className="card wide">
          <div className="eyebrow">{tx.requirementsEyebrow}</div>
          <h2 style={{ marginTop: 6 }}><RequiredLabel text={tx.qualifications} /></h2>
          <Qualifications lang={lang} />
          <label className="choice">
            <input type="checkbox" checked={ackQualifications} onChange={(e) => setAckQualifications(e.target.checked)} />
            {tx.ackQualifications}
          </label>
        </div>
        <div className="card wide">
          <div className="eyebrow">{tx.rulesEyebrow}</div>
          <h2 style={{ marginTop: 6 }}><RequiredLabel text={tx.rules} /></h2>
          <RuleAndRegulations lang={lang} />
          <label className="choice">
            <input type="checkbox" checked={ackRules} onChange={(e) => setAckRules(e.target.checked)} />
            {tx.ackRules}
          </label>
          <Actions onNext={nextFromDetails} />
        </div>
      </>
    );

  /* ---------- Register 2: eligibility (+ partner) ---------- */
  if (step === "eligibility")
    return (
      <>
        <Header eyebrow={stepLabel} title={tx.eligibilityTitle} sub={tx.eligibilityDesc} />
        {doubles && (
          <div className="card wide">
            <h2 style={{ marginTop: 0 }}>{tx.partnerTitle}</h2>
            <div className="notice">{tx.partnerNotice}</div>
            <div className="grid" style={{ marginTop: 14 }}>
              <div className="field" style={{ position: "relative" }}>
                <span><RequiredLabel text={tx.partnerName} /></span>
                <input
                  value={partnerNameQuery}
                  autoComplete="off"
                  placeholder={tx.partnerSearchPlaceholder}
                  onChange={(e) => {
                    setPartnerNameQuery(e.target.value);
                    setPartnerPhoneQuery("");
                    if (partner.player_id) setPartner({ player_id: "", name: "", phone: "", level: "" });
                  }}
                />
                {partnerSearchBusy && <small className="muted">{tx.partnerSearching}</small>}
                {!partner.player_id && partnerSuggestions.length > 0 && (
                  <div className="partner-suggestions">
                    {partnerSuggestions.map((p) => (
                      <button key={p.player_id} type="button" className="partner-suggestion" onClick={() => selectPartner(p)}>
                        <span>
                          <b>{p.name}</b>
                          <small>{p.phone || "—"}{p.level !== null && p.level !== undefined ? ` · ${tx.levelShort} ${Number(p.level).toFixed(1)}` : ""}</small>
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <label className="field">
                <span><RequiredLabel text={tx.partnerPhone} /></span>
                <input
                  type="tel"
                  value={partnerPhoneQuery}
                  autoComplete="off"
                  placeholder={tx.partnerPhonePlaceholder}
                  onChange={(e) => {
                    setPartnerPhoneQuery(e.target.value);
                    setPartnerNameQuery("");
                    if (partner.player_id) setPartner({ player_id: "", name: "", phone: "", level: "" });
                  }}
                />
              </label>
              <label className="field">
                <span><RequiredLabel text={tx.partnerLevel} /></span>
                <input value={partner.level ? `${tx.levelShort} ${partner.level}` : ""} readOnly placeholder={tx.partnerLevelSelect} />
              </label>
            </div>
            {partner.player_id && <div className="notice">{tx.partnerSelected}</div>}
          </div>
        )}
        <div className="card wide">
          {QUESTION_KEYS.map((key, i) => (
            <div className="question" key={key}>
              <b>
                {i + 1}. {tx.questions[i]}
              </b>
              <div className="opts">
                {["no", "yes"].map((v) => (
                  <label key={v}>
                    <input type="radio" name={key} checked={answers[key] === v} onChange={() => setAnswers({ ...answers, [key]: v })} />{" "}
                    {v === "yes" ? t.common.yes : t.common.no}
                  </label>
                ))}
              </div>
            </div>
          ))}
          <div className="notice yellow">{tx.redYellow}</div>
          <Actions onNext={nextFromEligibility} back="details" label={hasTitles ? t.common.continue : tx.reviewButton} />
        </div>
      </>
    );

  /* ---------- Register 3: championship titles ---------- */
  if (step === "titles")
    return (
      <>
        <Header
          eyebrow={stepLabel}
          title={tx.titlesTitle}
          sub={tx.titlesDesc}
        />
        <div className="card wide">
          <div className="notice">{tx.titlesNotice}</div>
          {titles.length > 0 && (
            <div className="title-list">
              {titles.map((h) => (
                <div className="title-row" key={h.external_history_id}>
                  <div>
                    <b>{h.tournament_name}</b>
                    <div className="muted small">
                      {h.category_name || `${opt(lang, h.format)} ${h.level ?? ""}`} · {h.tournament_year ?? "—"}
                    </div>
                  </div>
                  <button className="btn secondary" type="button" disabled={busy} onClick={() => removeTitle(h.external_history_id)}>
                    {tx.remove}
                  </button>
                </div>
              ))}
            </div>
          )}
          {titles.length === 0 && !adding && (
            <div className="empty-state">
              <b>{tx.noTitles}</b>
              <p className="small muted">{tx.noTitlesHint}</p>
            </div>
          )}
          {adding ? (
            <div className="add-box">
              <div className="grid">
                <label className="field">
                  <span><RequiredLabel text={tx.tTournament} /></span>
                  <input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder={tx.tTournamentPh} />
                </label>
                <label className="field">
                  <span><RequiredLabel text={tx.tCategory} /></span>
                  <select value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })}>
                    <option value="">{tx.tCategoryPh}</option>
                    {CHAMPION_CATEGORIES.map((g) => (
                      <optgroup key={g.group} label={g.group === "SINGLES" ? t.common.singles : t.common.doubles}>
                        {g.items.map((c) => (
                          <option key={c.name} value={c.name}>
                            {c.name}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span><RequiredLabel text={tx.tYear} /></span>
                  <input inputMode="numeric" maxLength={4} value={draft.year} onChange={(e) => setDraft({ ...draft, year: e.target.value.replace(/\D/g, "") })} placeholder="2025" />
                </label>
              </div>
              <div className="inline-actions">
                <button className="btn" type="button" onClick={addTitle} disabled={busy}>
                  {tx.saveTitle}
                </button>
                <button className="btn secondary" type="button" onClick={() => setAdding(false)} disabled={busy}>
                  {tx.cancel}
                </button>
              </div>
            </div>
          ) : (
            <button className="btn secondary" type="button" onClick={() => setAdding(true)}>
              {tx.addTitle}
            </button>
          )}
          <Actions onNext={nextFromTitles} back="eligibility" label={tx.reviewButton} />
        </div>
      </>
    );

  /* ---------- Review + consent + submit ---------- */
  const check = (key: keyof typeof consent, title: string, body: string) => (
    <label className="choice">
      <input type="checkbox" checked={consent[key]} onChange={(e) => setConsent({ ...consent, [key]: e.target.checked })} />
      <span>
        <b><RequiredLabel text={title} /></b>
        <small>{body}</small>
      </span>
    </label>
  );

  return (
    <>
      <Header eyebrow={tx.reviewEyebrow} title={tx.reviewTitle} sub={tx.reviewDesc} />
      <div className="card wide">
        <h2 style={{ marginTop: 0 }}>{tx.playerProfile}</h2>
        <ProfileCard />
        <div className="kv"><span>{tx.name}</span><span>{str(player.name)}{player.nickname ? ` (${str(player.nickname)})` : ""}</span></div>
        <div className="kv"><span>{tx.phone}</span><span>{str(player.phone) || "—"}</span></div>
        <div className="kv"><span>{tx.email}</span><span>{str(player.email) || "—"}</span></div>
        <div className="kv"><span>{tx.dob}</span><span>{str(player.date_of_birth) || "—"}</span></div>
        <div className="kv"><span>{tx.gender}</span><span>{player.gender ? opt(lang, str(player.gender)) : "—"}</span></div>
        <div className="kv"><span>{tx.experience}</span><span>{opt(lang, experienceLabel(player.tennis_experience_years as number | null))}</span></div>
        <div className="kv"><span>{tx.court}</span><span>{str(player.regular_tennis_court) || "—"}</span></div>
        <div className="kv"><span>{tx.emergency}</span><span>{[str(player.emergency_contact_name), str(player.emergency_contact_phone)].filter(Boolean).join(" · ") || "—"}</span></div>
        <div className="kv"><span>{tx.skills}</span><span>{SKILLS.map((s) => opt(lang, savedSkills[s.key] || s.default)).join(" · ")}</span></div>
        <p className="small muted">
          {tx.wrongDetails1} <Link href="/profile">{t.shell.profile}</Link> {tx.wrongDetails2}
        </p>
      </div>
      <div className="card wide">
        <h2 style={{ marginTop: 0 }}>{tx.application}</h2>
        <div className="kv"><span>{tx.category}</span><span>{division.name}</span></div>
        <div className="kv"><span>{tx.fee}</span><span>{money(division.fee)}{doubles ? t.common.perPair : ""}</span></div>
        <div className="kv"><span>{tx.preferredDate}</span><span>{dateLabel}</span></div>
        {doubles && <div className="kv"><span>{tx.partner}</span><span>{partner.name}{partner.phone ? ` · ${partner.phone}` : ""} · {tx.levelShort} {partner.level}</span></div>}
        <div className="kv">
          <span>{tx.answers}</span>
          <span>{QUESTION_KEYS.map((key, i) => `${i + 1}: ${answers[key] === "yes" ? t.common.yes : t.common.no}`).join(" · ")}</span>
        </div>
        <div className="kv">
          <span>{tx.titles}</span>
          <span>{titles.length ? titles.map((h) => `${h.tournament_name} ${h.category_name ?? ""} ${h.tournament_year ?? ""}`.trim()).join(", ") : t.common.none}</span>
        </div>
        <p className="small muted">{tx.checkedOnSubmit}</p>
      </div>
      <div className="card wide">
        <h2 style={{ marginTop: 0 }}>{tx.consentTitle}</h2>
        {check("pdpa", tx.pdpaTitle, tx.pdpaBody)}
        {check("photo_video", tx.photoTitle, tx.photoBody)}
        {check("marketing", tx.marketingTitle, tx.marketingBody)}
        {check("accuracy", tx.accuracyTitle, tx.accuracyBody)}
        <Actions onNext={submit} back={hasTitles ? "titles" : "eligibility"} label={tx.submit} />
      </div>
    </>
  );
}
