import Link from "next/link";
import LinkPending from "@/components/LinkPending";
import RulesText from "@/components/RulesText";
import RuleAndRegulations from "@/components/RuleAndRegulations";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Player } from "@/lib/players";
import { money } from "@/lib/admin/types";
import type { Tournament } from "@/lib/admin/types";
import { fmtDate, fmtDateTime, isRegistrationOpen, myEligibility, type DivisionWithCount } from "@/lib/tournaments";
import { getI18n } from "@/lib/lang";
import { opt, reasonText } from "@/lib/i18n";
import { getTournamentBannerUrl } from "@/lib/tournament-assets";

export default async function TournamentView({
  supabase,
  player,
  tournament: t,
  divisions,
}: {
  supabase: SupabaseClient;
  player: Player;
  tournament: Tournament;
  divisions: DivisionWithCount[];
}) {
  const { lang, t: d } = await getI18n();
  const tx = d.tournament;
  const id = t.tournament_id;
  const open = isRegistrationOpen(t);
  const notYet = new Date() < new Date(t.registration_open_at);
  const closedNote = notYet ? tx.opensAt(fmtDateTime(t.registration_open_at, lang)) : tx.closedAt(fmtDateTime(t.registration_close_at, lang));
  const description = (lang === "th" ? t.description_th : null) || t.description_en;
  const customRules = lang === "th" ? t.rules_th : t.rules_en;
  const bannerUrl = await getTournamentBannerUrl(supabase, t.banner_path);

  const [mineResult, eligibility] = await Promise.all([
    supabase
      .from("registrations")
      .select("registration_id,division_id,registration_status")
      .eq("main_player_id", player.player_id)
      .eq("tournament_id", id)
      .neq("registration_status", "REJECTED"),
    myEligibility(supabase, id),
  ]);
  const { data: mine } = mineResult;
  const mineByDivision = new Map((mine || []).map((r) => [r.division_id as string, r.registration_id as string]));

  return (
    <>
      <div className="eyebrow">{tx.eyebrow}</div>
      <h1>{t.name}</h1>
      <p className="muted">
        {fmtDate(t.start_at, lang)}–{fmtDate(t.end_at, lang)} · {t.venue || "Backspin Tennis Club"}
      </p>
      {bannerUrl && (
        <div className="tournament-banner">
          <img src={bannerUrl} alt={t.name} />
        </div>
      )}

      <div className="card wide">
        <div className="meta3">
          <div>
            <b>{tx.registration}</b>
            <div className="muted">
              {fmtDateTime(t.registration_open_at, lang)} – {fmtDateTime(t.registration_close_at, lang)}
            </div>
          </div>
          <div>
            <b>{tx.paymentDeadline}</b>
            <div className="muted">{fmtDateTime(t.payment_deadline_at, lang)}</div>
          </div>
          <div>
            <b>{tx.format}</b>
            <div className="muted">{tx.formatValue}</div>
          </div>
        </div>
        {description && (
          <p className="muted" style={{ whiteSpace: "pre-line" }}>
            {description}
          </p>
        )}
        <h2>{tx.rules}</h2>
        {customRules ? <RulesText text={customRules} /> : <RuleAndRegulations lang={lang} />}
        <div className="notice">{tx.waitingNote}</div>
      </div>

      <div style={{ marginTop: 28 }}>
        <div className="eyebrow">{tx.categoriesEyebrow}</div>
        <h2 style={{ margin: "4px 0" }}>{tx.categoriesTitle}</h2>
        <p className="muted">{tx.categoriesDesc}</p>
      </div>
      {!open && <div className="notice yellow">{closedNote}</div>}

      <div className="stack">
        {divisions.length ? (
          divisions.map((div) => {
            const doubles = div.format === "DOUBLES";
            const unit = doubles ? tx.pairs : tx.players;
            const full = div.active_count >= div.capacity;
            const pct = div.capacity ? Math.min(100, (div.active_count / div.capacity) * 100) : 0;
            const existing = mineByDivision.get(div.division_id);
            const elig = eligibility.get(div.division_id);
            const blocked = elig?.result === "RED" ? reasonText(lang, elig.reason ?? "") : null;
            const badge = !div.is_open
              ? tx.badge.closed
              : !open
                ? notYet
                  ? tx.badge.opensSoon
                  : tx.badge.closed
                : blocked && !existing
                  ? tx.badge.notEligible
                  : full
                    ? tx.badge.full
                    : tx.badge.open;
            return (
              <div className="card category" key={div.division_id}>
                <div className="category-head">
                  <div>
                    <span className="badge blue">{opt(lang, div.format)}</span>
                    <h2>{div.name}</h2>
                    <div className="muted">
                      {d.common.level} {Number(div.level).toFixed(1)} · {money(div.fee)}
                      {doubles ? d.common.perPair : ""}
                    </div>
                  </div>
                  <div className="capacity">
                    <div>
                      <b>
                        {div.active_count} / {div.capacity}
                      </b>{" "}
                      {unit}
                    </div>
                    <div className="capacity-bar">
                      <span style={{ width: `${pct}%` }} />
                    </div>
                    <div className="small muted">{full ? tx.currentlyFull : tx.remaining(div.capacity - div.active_count, unit)}</div>
                  </div>
                </div>
                <div className="category-foot">
                  <span className={`badge ${!open || !div.is_open || (blocked && !existing) ? "red" : full ? "yellow" : "green"}`}>{badge}</span>
                  {existing ? (
                    <Link className="btn secondary" href={`/applications/${existing}`}><LinkPending />
                      {tx.viewApplication}
                    </Link>
                  ) : open && div.is_open && blocked ? (
                    <button className="btn" type="button" disabled>
                      {tx.notEligible}
                    </button>
                  ) : open && div.is_open ? (
                    <Link className={`btn ${full ? "secondary" : ""}`} href={`/tournaments/${id}/register/${div.division_id}`}><LinkPending />
                      {full ? tx.joinWaiting : tx.register}
                    </Link>
                  ) : (
                    <button className="btn" type="button" disabled>
                      {!div.is_open ? tx.categoryClosed : notYet ? tx.opensOn(fmtDate(t.registration_open_at, lang)) : tx.registrationClosed}
                    </button>
                  )}
                </div>
                {blocked && !existing && open && div.is_open && <div className="notice red">{blocked}</div>}
              </div>
            );
          })
        ) : (
          <div className="card center muted">{tx.noCategories}</div>
        )}
      </div>
      <div className="notice">{tx.capacityNote}</div>
    </>
  );
}
