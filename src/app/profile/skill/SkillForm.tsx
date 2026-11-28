"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { DOMINANT_HANDS, SKILL_LEVELS, SKILLS } from "@/lib/profile-options";

export default function SkillForm({ playerId, saved }: { playerId: string; saved: Record<string, string> }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const f = new FormData(e.currentTarget);
    const skill = {
      skill_level: String(f.get("skill_level") ?? "1"),
      dominant_hand: String(f.get("dominant_hand") ?? "Right"),
      ...Object.fromEntries(SKILLS.map((x) => [x.key, String(f.get(x.key) ?? x.default)])),
    };
    const db = createClient();

    const { data: savedPlayer, error: saveError } = await db
      .from("players")
      .update({ skill_profile: skill, updated_at: new Date().toISOString() })
      .eq("player_id", playerId)
      .select("*")
      .single();

    if (saveError) {
      setError(`Could not save your skill profile. ${saveError.message}`);
      setBusy(false);
      return;
    }
    if (!savedPlayer) {
      setError("Could not verify your saved skill profile.");
      setBusy(false);
      return;
    }

    router.push("/tournaments");
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit}>
      <div className="grid">
        <label className="field">
          <span>Skill Level *</span>
          <select name="skill_level" defaultValue={saved.skill_level || "1"} required>
            {SKILL_LEVELS.map((level) => (
              <option key={level} value={level}>Level {level}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Dominant Hand *</span>
          <select name="dominant_hand" defaultValue={saved.dominant_hand || "Right"} required>
            {DOMINANT_HANDS.map((hand) => <option key={hand}>{hand}</option>)}
          </select>
        </label>
        {SKILLS.map((x) => (
          <label className="field" key={x.key}>
            <span>{x.key}</span>
            <select name={x.key} defaultValue={x.options.includes(saved[x.key]) ? saved[x.key] : x.default}>
              {x.options.map((o) => <option key={o}>{o}</option>)}
            </select>
          </label>
        ))}
      </div>
      <div className="notice">
        You can edit your profile and skill information later. Submitted tournament applications remain
        unchanged as snapshots.
      </div>
      {error && <div className="notice red">{error}</div>}
      <div className="actions">
        <Link className="btn secondary" href="/profile">Back</Link>
        <button className="btn" type="submit" disabled={busy}>
          {busy ? "Saving…" : "Save Profile & View Tournaments"}
        </button>
      </div>
    </form>
  );
}
