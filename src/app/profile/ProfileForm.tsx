"use client";

import { useState } from "react";
import Spinner from "@/components/Spinner";
import RequiredLabel from "@/components/RequiredLabel";
import { useRouter } from "next/navigation";
import { useForm, type RegisterOptions } from "react-hook-form";
import { createClient } from "@/lib/supabase/client";
import type { Player } from "@/lib/players";
import { EXPERIENCE, GENDERS, OCCUPATIONS, experienceLabel, experienceYears } from "@/lib/profile-options";
import { dict, opt, type Lang } from "@/lib/i18n";
import { optimizeImageUpload } from "@/lib/image-optimization";

const s = (v: unknown) => (typeof v === "string" ? v : "");
const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
const digits = (v: string) => v.replace(/[\s-]/g, "");
const PHONE = /^\+?\d{9,15}$/;
const LINE_ID = /^@?[a-zA-Z0-9._-]{1,20}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const LEGACY_OCCUPATIONS: Record<string, string> = {
  "Private Company Employee": "Company Employee",
  "นักเรียน นักศึกษา": "Student",
  "พนักงานบริษัทเอกชน": "Company Employee",
  "ข้าราชการ/รัฐวิสาหกิจ": "Government / State Enterprise",
  "เจ้าของกิจการ": "Business Owner",
  "ฟรีแลนซ์": "Freelancer",
};

type Values = {
  name: string;
  nickname: string;
  phone: string;
  email: string;
  date_of_birth: string;
  gender: string;
  occupation: string;
  line_id: string;
  instagram_id: string;
  regular_tennis_court: string;
  experience: string;
  medical_condition: string;
  emergency_contact_name: string;
  emergency_contact_phone: string;
  photo: FileList | null;
};

export default function ProfileForm({ player, fallbackEmail, photoUrl, lang }: { player: Player; fallbackEmail: string | null; photoUrl: string | null; lang: Lang }) {
  const tx = dict(lang).profile;
  const common = dict(lang).common;
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false); // saved; next page is loading

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    mode: "onTouched",
    defaultValues: {
      name: s(player.name),
      nickname: s(player.nickname),
      phone: s(player.phone),
      email: s(player.email) || fallbackEmail || "",
      date_of_birth: s(player.date_of_birth),
      gender: s(player.gender),
      occupation: LEGACY_OCCUPATIONS[s(player.occupation)] ?? s(player.occupation),
      line_id: s(player.line_id),
      instagram_id: s(player.instagram_id),
      regular_tennis_court: s(player.regular_tennis_court),
      experience: experienceLabel(player.tennis_experience_years as number | null),
      medical_condition: s(player.medical_condition),
      emergency_contact_name: s(player.emergency_contact_name),
      emergency_contact_phone: s(player.emergency_contact_phone),
      photo: null,
    },
  });

  // Required text: whitespace alone does not count.
  const required = (message = tx.errRequired) => ({ validate: { filled: (v: unknown) => String(v ?? "").trim() !== "" || message } });
  const phoneRules: RegisterOptions<Values, "phone"> = {
    validate: {
      filled: (v) => v.trim() !== "" || tx.errRequired,
      format: (v) => PHONE.test(digits(v)) || tx.errPhone,
    },
  };

  async function onSubmit(v: Values) {
    setError(null);
    const text = (x: string) => x.trim() || null;
    const file = v.photo?.[0] ?? null;
    try {
      const desired: Record<string, unknown> = {
        name: text(v.name),
        nickname: text(v.nickname),
        phone: digits(v.phone) || null,
        email: text(v.email) || fallbackEmail || null,
        date_of_birth: text(v.date_of_birth),
        gender: text(v.gender),
        occupation: text(v.occupation),
        line_id: text(v.line_id),
        instagram_id: text(v.instagram_id),
        regular_tennis_court: text(v.regular_tennis_court),
        tennis_experience_years: experienceYears(v.experience),
        medical_condition: text(v.medical_condition),
        emergency_contact_name: text(v.emergency_contact_name),
        emergency_contact_phone: digits(v.emergency_contact_phone) || null,
      };

      const current: Record<string, unknown> = {
        name: text(s(player.name)),
        nickname: text(s(player.nickname)),
        phone: digits(s(player.phone)) || null,
        email: text(s(player.email)) || fallbackEmail || null,
        date_of_birth: text(s(player.date_of_birth)),
        gender: text(s(player.gender)),
        occupation: text(s(player.occupation)),
        line_id: text(s(player.line_id)),
        instagram_id: text(s(player.instagram_id)),
        regular_tennis_court: text(s(player.regular_tennis_court)),
        tennis_experience_years: experienceYears(experienceLabel(player.tennis_experience_years as number | null)),
        medical_condition: text(s(player.medical_condition)),
        emergency_contact_name: text(s(player.emergency_contact_name)),
        emergency_contact_phone: digits(s(player.emergency_contact_phone)) || null,
      };

      const changed = Object.keys(desired).some((key) => desired[key] !== current[key]);

      if (changed || file) {
        const db = createClient();
        const update: Record<string, unknown> = {
          ...desired,
          updated_at: new Date().toISOString(),
        };
        if (file) {
          const path = `${player.player_id}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
          const optimizedFile = await optimizeImageUpload(file, "profile");
          const optimizedPath = `${player.player_id}/${Date.now()}-${optimizedFile.name}`;
          const up = await db.storage.from("profile-photos").upload(optimizedPath, optimizedFile, { upsert: true, cacheControl: "86400" });
          if (up.error) throw up.error;
          update.profile_photo_path = optimizedPath;
        }
        const { error } = await db.from("players").update(update).eq("player_id", player.player_id);
        if (error) throw error;
      }

      setLeaving(true);
      router.push("/profile/skill");
    } catch (err) {
      setError(`${tx.saveError} ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  const today = new Date().toISOString().slice(0, 10);

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <div className="profile-photo-editor">
        {photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="profile-photo-preview profile-photo-preview-large" src={photoUrl} alt={tx.photo} />
        ) : (
          <div className="profile-photo-placeholder">?</div>
        )}
        <div className="profile-photo-editor-copy">
          <h2>{tx.photo}</h2>
          <p className="muted">{photoUrl ? (player.profile_photo_path ? tx.photoOnFile : tx.photoFromLine) : tx.photoHint}</p>
          <label className="field profile-photo-file-field">
            <span>{tx.changePhoto}</span>
            <input
              {...register("photo", {
                validate: {
                  present: (files) => Boolean(photoUrl || files?.length) || tx.photoRequired,
                  image: (files) => {
                    const file = files?.[0];
                    return !file || (file.type.startsWith("image/") && file.size <= MAX_PHOTO_BYTES) || tx.errPhoto;
                  },
                },
              })}
              type="file"
              accept="image/*"
            />
            {errors.photo?.message && <small className="field-error">{errors.photo.message}</small>}
          </label>
        </div>
      </div>
      <h2>{tx.personal}</h2>
      <div className="grid">
        <Field label={tx.name} error={errors.name?.message}>
          <input {...register("name", required(tx.errName))} autoComplete="name" />
        </Field>
        <Field label={tx.nickname}>
          <input {...register("nickname")} />
        </Field>
        <Field label={tx.phone} error={errors.phone?.message}>
          <input {...register("phone", phoneRules)} type="tel" inputMode="tel" autoComplete="tel" />
        </Field>
        <Field label={tx.email} error={errors.email?.message}>
          <input
            {...register("email", {
              validate: {
                filled: (v) => v.trim() !== "" || tx.errRequired,
                format: (v) => EMAIL.test(v.trim()) || tx.errEmail,
              },
            })}
            type="email"
            autoComplete="email"
          />
        </Field>
        <Field label={tx.dob} error={errors.date_of_birth?.message}>
          <input
            {...register("date_of_birth", {
              validate: {
                filled: (v) => v !== "" || tx.errRequired,
                range: (v) => (v >= "1900-01-01" && v <= today) || tx.errDob,
              },
            })}
            type="date"
            max={today}
          />
        </Field>
        <Field label={tx.gender} error={errors.gender?.message}>
          <select {...register("gender", required())}>
            <option value="" disabled>
              {tx.selectGender}
            </option>
            {GENDERS.map((g) => (
              <option key={g} value={g}>
                {opt(lang, g)}
              </option>
            ))}
          </select>
        </Field>
        <Field label={tx.occupation}>
          <select {...register("occupation")}>
            <option value="" disabled>
              {lang === "th" ? "เลือกอาชีพ" : "Select occupation"}
            </option>
            {OCCUPATIONS.map((occupation) => (
              <option key={occupation} value={occupation}>
                {opt(lang, occupation)}
              </option>
            ))}
            {s(player.occupation) && !OCCUPATIONS.includes(s(player.occupation) as (typeof OCCUPATIONS)[number]) && (
              <option value={s(player.occupation)}>{s(player.occupation)}</option>
            )}
          </select>
        </Field>
        <Field label={tx.lineId} error={errors.line_id?.message}>
          <input
            {...register("line_id", {
              validate: {
                filled: (v) => v.trim() !== "" || tx.errRequired,
                format: (v) => LINE_ID.test(v.trim()) || tx.errLineId,
              },
            })}
            autoCapitalize="none"
          />
        </Field>
        <Field label={tx.instagram}>
          <input {...register("instagram_id")} autoCapitalize="none" />
        </Field>
        <Field label={tx.court} error={errors.regular_tennis_court?.message} hint={tx.courtHint}>
          <input {...register("regular_tennis_court", required())} />
        </Field>
        <Field label={tx.experience} error={errors.experience?.message}>
          <select {...register("experience", required())}>
            <option value="" disabled>
              {lang === "th" ? "เลือกประสบการณ์" : "Select experience"}
            </option>
            {EXPERIENCE.map((x) => (
              <option key={x.label} value={x.label}>
                {opt(lang, x.label)}
              </option>
            ))}
          </select>
        </Field>
        <Field label={tx.medical} error={errors.medical_condition?.message} hint={tx.medicalHint}>
          <input {...register("medical_condition", required())} />
        </Field>
        <Field label={tx.emergencyName} error={errors.emergency_contact_name?.message}>
          <input {...register("emergency_contact_name", required())} />
        </Field>
        <Field label={tx.emergencyPhone} error={errors.emergency_contact_phone?.message}>
          <input
            {...register("emergency_contact_phone", {
              validate: {
                filled: (v) => v.trim() !== "" || tx.errRequired,
                format: (v) => PHONE.test(digits(v)) || tx.errPhone,
                different: (v, all) => digits(v) !== digits(all.phone) || tx.errSamePhone,
              },
            })}
            type="tel"
            inputMode="tel"
          />
        </Field>
      </div>
      {error && <div className="notice red">{error}</div>}
      <div className="actions">
        <button className="btn" type="submit" disabled={isSubmitting || leaving}>
          {isSubmitting || leaving ? <><Spinner />{common.saving}</> : tx.next}
        </button>
      </div>
    </form>
  );
}

function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className={`field${error ? " invalid" : ""}`}>
      <span><RequiredLabel text={label} /></span>
      {children}
      {hint && <small className="field-hint">{hint}</small>}
      {error && <small className="field-error">{error}</small>}
    </label>
  );
}
