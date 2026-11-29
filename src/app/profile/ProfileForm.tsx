"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { Player } from "@/lib/players";
import { EXPERIENCE, GENDERS, experienceLabel, experienceYears } from "@/lib/profile-options";
import { dict, opt, type Lang } from "@/lib/i18n";

const s = (v: unknown) => (typeof v === "string" ? v : "");

export default function ProfileForm({ player, fallbackEmail, lang }: { player: Player; fallbackEmail: string | null; lang: Lang }) {
  const tx = dict(lang).profile;
  const common = dict(lang).common;
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const f = new FormData(e.currentTarget);
    const text = (k: string) => String(f.get(k) ?? "").trim() || null;
    const photo = f.get("photo");
    const file = photo instanceof File && photo.size > 0 ? photo : null;

    try {
      if (!player.profile_photo_path && !file) {
        throw new Error(tx.photoRequired);
      }
      const db = createClient();
      const update: Record<string, unknown> = {
        name: text("name"),
        nickname: text("nickname"),
        phone: text("phone"),
        email: text("email") || fallbackEmail,
        date_of_birth: text("date_of_birth"),
        gender: text("gender"),
        occupation: text("occupation"),
        line_id: text("line_id"),
        instagram_id: text("instagram_id"),
        regular_tennis_court: text("regular_tennis_court"),
        tennis_experience_years: experienceYears(String(f.get("experience") ?? "")),
        medical_condition: text("medical_condition"),
        emergency_contact_name: text("emergency_contact_name"),
        emergency_contact_phone: text("emergency_contact_phone"),
        updated_at: new Date().toISOString(),
      };
      if (file) {
        const path = `${player.player_id}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
        const up = await db.storage.from("profile-photos").upload(path, file, { upsert: true });
        if (up.error) throw up.error;
        update.profile_photo_path = path;
      }
      const { error } = await db.from("players").update(update).eq("player_id", player.player_id);
      if (error) throw error;
      router.push("/profile/skill");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error && err.message === tx.photoRequired ? tx.photoRequired : `${tx.saveError} ${err instanceof Error ? err.message : String(err)}`);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit}>
      <h2>{tx.personal}</h2>
      <div className="grid">
        <Field label={tx.name} name="name" defaultValue={s(player.name)} required />
        <Field label={tx.nickname} name="nickname" defaultValue={s(player.nickname)} />
        <Field label={tx.phone} name="phone" type="tel" defaultValue={s(player.phone)} required />
        <Field label={tx.email} name="email" type="email" defaultValue={s(player.email) || fallbackEmail || ""} required />
        <Field label={tx.dob} name="date_of_birth" type="date" defaultValue={s(player.date_of_birth)} required />
        <label className="field">
          <span>{tx.gender}</span>
          <select name="gender" defaultValue={s(player.gender)} required>
            <option value="" disabled>
              {tx.selectGender}
            </option>
            {GENDERS.map((g) => (
              <option key={g} value={g}>
                {opt(lang, g)}
              </option>
            ))}
          </select>
        </label>
        <Field label={tx.occupation} name="occupation" defaultValue={s(player.occupation)} />
        <Field label={tx.lineId} name="line_id" defaultValue={s(player.line_id)} required />
        <Field label={tx.instagram} name="instagram_id" defaultValue={s(player.instagram_id)} />
        <Field label={tx.court} name="regular_tennis_court" defaultValue={s(player.regular_tennis_court)} />
        <label className="field">
          <span>{tx.experience}</span>
          <select name="experience" defaultValue={experienceLabel(player.tennis_experience_years as number | null)}>
            {EXPERIENCE.map((x) => (
              <option key={x.label} value={x.label}>
                {opt(lang, x.label)}
              </option>
            ))}
          </select>
        </label>
        <Field label={tx.medical} name="medical_condition" defaultValue={s(player.medical_condition)} />
        <Field label={tx.emergencyName} name="emergency_contact_name" defaultValue={s(player.emergency_contact_name)} required />
        <Field label={tx.emergencyPhone} name="emergency_contact_phone" type="tel" defaultValue={s(player.emergency_contact_phone)} required />
        <label className="field">
          <span>{tx.photo} {player.profile_photo_path ? "" : "*"}</span>
          <input type="file" name="photo" accept="image/*" />
          <small className="muted">
            {player.profile_photo_path ? tx.photoOnFile : tx.photoHint}
          </small>
        </label>
      </div>
      {error && <div className="notice red">{error}</div>}
      <div className="actions">
        <button className="btn" type="submit" disabled={busy}>
          {busy ? common.saving : tx.next}
        </button>
      </div>
    </form>
  );
}

function Field({ label, ...input }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="field">
      <span>{label}</span>
      <input {...input} />
    </label>
  );
}
