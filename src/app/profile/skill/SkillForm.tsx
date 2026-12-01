"use client";

import { useState } from "react";
import Spinner from "@/components/Spinner";
import LinkPending from "@/components/LinkPending";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { SKILLS, suggestedLevel } from "@/lib/profile-options";
import { dict, opt, type Lang } from "@/lib/i18n";

export default function SkillForm({
  playerId,
  saved,
  levelMethod,
  lang,
}: {
  playerId: string;
  saved: Record<string, string>;
  /** How the current level was set; only a questionnaire level is recalculated here. */
  levelMethod: string | null;
  lang: Lang;
}) {
  const t = dict(lang);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const f = new FormData(e.currentTarget);
    const missing = SKILLS.filter((x) => !String(f.get(x.key) ?? "").trim());
    if (missing.length) {
      setError(lang === "th" ? "กรุณาเลือกทักษะให้ครบทุกข้อ" : "Please select an answer for every skill question.");
      setBusy(false);
      return;
    }
    const skill = Object.fromEntries(SKILLS.map((x) => [x.key, String(f.get(x.key))]));
    const sameSkill = SKILLS.every((x) => saved[x.key] === skill[x.key]);

    if (!sameSkill) {
      const update: Record<string, unknown> = {
        skill_profile: skill,
        updated_at: new Date().toISOString(),
      };
      // Suggested level from the answers; not shown to the player. Never overwrite a level set another way.
      if (levelMethod === null || levelMethod === "SKILL_QUESTIONNAIRE") {
        update.level = suggestedLevel(skill);
        update.level_method = "SKILL_QUESTIONNAIRE";
        update.level_assessed_at = new Date().toISOString();
      }

      const { error } = await createClient()
        .from("players")
        .update(update)
        .eq("player_id", playerId);

      if (error) {
        setError(`${t.profile.skillSaveError} ${error.message}`);
        setBusy(false);
        return;
      }
    }

    router.push("/profile/level");
  }

  return (
    <form onSubmit={onSubmit}>
      <div className="grid">
        {SKILLS.map((x) => (
          <label className="field" key={x.key}>
            <span>{opt(lang, x.key)} *</span>
            <select name={x.key} defaultValue={x.options.includes(saved[x.key]) ? saved[x.key] : ""} required>
              <option value="" disabled>
                {lang === "th" ? "เลือกคำตอบ" : "Select an answer"}
              </option>
              {x.options.map((o) => (
                <option key={o} value={o}>
                  {opt(lang, o)}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <div className="notice">{t.profile.skillNote}</div>
      {error && <div className="notice red">{error}</div>}
      <div className="actions">
        <Link className="btn secondary" href="/profile"><LinkPending />
          {t.common.back}
        </Link>
        <button className="btn" type="submit" disabled={busy}>
          {busy ? <><Spinner />{t.common.saving}</> : t.profile.skillSubmit}
        </button>
      </div>
    </form>
  );
}
