import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { loadTournamentData } from "@/lib/admin/server";

const PROFILE_FIELDS = [
  "name",
  "nickname",
  "phone",
  "email",
  "date_of_birth",
  "gender",
  "occupation",
  "medical_condition",
  "emergency_contact_name",
  "emergency_contact_phone",
  "line_id",
  "instagram_id",
  "regular_tennis_court",
  "tennis_experience_years",
  "verification_status",
  "skill_profile",
  "level",
  "level_method",
  "level_assessed_at",
  "self_level",
  "self_level_answered_at",
] as const;

const IMAGE_FIELDS = new Set(["profile_photo_path", "level_evidence_path", "photo", "photo_path", "image", "image_path"]);

const cell = (value: unknown) => {
  if (value === null || value === undefined) return "";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
};

export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || user.app_metadata?.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const t = new URL(request.url).searchParams.get("t");
  if (!t) return NextResponse.json({ error: "Missing tournament" }, { status: 400 });

  const { registrations } = await loadTournamentData(supabase, t);

  const partnerIds = registrations
    .map((a) => {
      const partner = a.application_snapshot?.partner as { player_id?: string } | null | undefined;
      return partner?.player_id || null;
    })
    .filter((id): id is string => Boolean(id));

  const { data: partners, error: partnerError } = partnerIds.length
    ? await supabase.from("players").select("*").in("player_id", partnerIds)
    : { data: [], error: null };
  if (partnerError) throw partnerError;

  const partnerMap = new Map((partners || []).map((p) => [String(p.player_id), p as Record<string, unknown>]));

  const header = [
    "registration_id",
    "tournament_id",
    "division",
    "format",
    "category_level",
    "category_fee",
    "registration_status",
    "payment_status",
    "eligibility_result",
    "eligibility_reason",
    "preferred_competition_date",
    "submitted_at",
    "confirmed_at",
    "admin_note",
    "reject_reason",
    ...PROFILE_FIELDS.map((f) => `player_${f}`),
    "external_history_snapshot",
    "eligibility_answers",
    "skill_assessment",
    "partner_player_id",
    "partner_name",
    "partner_phone",
    "partner_level",
  ];

  const rows = registrations.map((a) => {
    const profile = (a.profile_snapshot || {}) as Record<string, unknown>;
    const application = (a.application_snapshot || {}) as Record<string, unknown>;
    const partner = (application.partner || {}) as Record<string, unknown>;
    const partnerProfile = partner.player_id ? partnerMap.get(String(partner.player_id)) : undefined;

    const profileValues = PROFILE_FIELDS.map((field) => {
      const value = profile[field];
      return IMAGE_FIELDS.has(field) ? "" : cell(value);
    });

    return [
      a.registration_id,
      a.tournament_id,
      a.divisions?.name,
      a.divisions?.format,
      a.divisions?.level,
      a.divisions?.fee,
      a.registration_status,
      a.payment_status,
      a.eligibility_result,
      a.eligibility_reason,
      application.preferred_competition_date_label || application.preferred_competition_date,
      a.submitted_at,
      a.confirmed_at,
      a.admin_note,
      a.reject_reason,
      ...profileValues,
      a.external_history_snapshot,
      a.eligibility_answers,
      a.skill_assessment,
      partner.player_id || "",
      partner.name || "",
      partner.phone || "",
      partner.level ?? (partnerProfile?.level ?? ""),
    ];
  });

  const cell = (value: unknown) => `"${String(value ?? "").replaceAll('"', '""')}"`;
  const lines = [header.map(cell).join(","), ...rows.map((row) => row.map(cell).join(","))];

  return new NextResponse("\uFEFF" + lines.join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="backspin-registrations-${t}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
