"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { SKILLS } from "@/lib/profile-options";
import { dict, opt, type Lang } from "@/lib/i18n";

export default function SkillForm({ playerId, saved, lang }: { playerId: string; saved: Record<string, string>; lang: Lang }) {
  const t = dict(lang);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const f = new FormData(e.currentTarget);
    const skill = Object.fromEntries(SKILLS.map((x) => [x.key, String(f.get(x.key) ?? x.default)]));
    const { error } = await createClient()
      .from("players")
      .update({ skill_profile: skill, updated_at: new Date().toISOString() })
      .eq("player_id", playerId);
    if (error) {
      setError(`${t.profile.skillSaveError} ${error.message}`);
      setBusy(false);
      return;
    }
    router.push("/");
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit}>
      <div className="grid">
        {SKILLS.map((x) => (
          <label className="field" key={x.key}>
            <span>{opt(lang, x.key)}</span>
            <select name={x.key} defaultValue={x.options.includes(saved[x.key]) ? saved[x.key] : x.default}>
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
        <Link className="btn secondary" href="/profile">
          {t.common.back}
        </Link>
        <button className="btn" type="submit" disabled={busy}>
          {busy ? t.common.saving : t.profile.skillSubmit}
        </button>
      </div>
    </form>
  );
}
