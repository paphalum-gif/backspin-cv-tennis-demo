import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { loadTournamentData } from "@/lib/admin/server";

const cell = (v: unknown) => `"${String(v ?? "").replaceAll('"', '""')}"`;

const SKILL_COLUMNS = [
  ["skill_rally", "Rally"],
  ["skill_serve", "Serve"],
  ["skill_net", "Net"],
  ["skill_match_experience", "Match Experience"],
  ["skill_unforced_errors", "Unforced Errors"],
] as const;

const PROFILE_COLUMNS = [
  "player_id","name","nickname","phone","email","date_of_birth","gender","occupation",
  "medical_condition","emergency_contact_name","emergency_contact_phone","line_id",
  "instagram_id","regular_tennis_court","tennis_experience_years","verification_status",
  "level","level_method","level_assessed_at","self_level","self_level_answered_at",
  ...SKILL_COLUMNS.map(([key]) => key),
  "external_history",
] as const;

async function exportPlayers(supabase: Awaited<ReturnType<typeof createClient>>) {
  const [{ data: players, error: playersError }, { data: history, error: historyError }] = await Promise.all([
    supabase.from("players").select("*").order("name"),
    supabase.from("external_tournament_history").select("*").order("tournament_year", { ascending: false }),
  ]);
  if (playersError) throw playersError;
  if (historyError) throw historyError;

  const historyByPlayer = new Map<string, Record<string, unknown>[]>();
  for (const h of history || []) {
    const list = historyByPlayer.get(String(h.player_id)) || [];
    list.push(h as Record<string, unknown>);
    historyByPlayer.set(String(h.player_id), list);
  }

  const rows = [
    PROFILE_COLUMNS.map(cell).join(","),
    ...(players || []).map((p) => {
      const histories = historyByPlayer.get(String(p.player_id)) || [];
      const skills = (p.skill_profile || {}) as Record<string, unknown>;
      const historyText = histories.map((h) => [
        h.tournament_name,h.tournament_year,h.format,h.category_name,h.level,h.result,h.partner_name,
      ].filter((x) => x !== null && x !== undefined && x !== "").join(" | ")).join(" || ");
      return PROFILE_COLUMNS.map((key) => cell(
        key === "external_history" ? historyText : key.startsWith("skill_")
          ? skills[SKILL_COLUMNS.find(([skillKey]) => skillKey === key)?.[1] || ""]
          : (p as Record<string, unknown>)[key],
      )).join(",");
    }),
  ];

  return new NextResponse("\uFEFF" + rows.join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="backspin-player-history.csv"',
      "Cache-Control": "no-store",
    },
  });
}

export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.app_metadata?.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const params = new URL(request.url).searchParams;
  if (params.get("mode") === "players") return exportPlayers(supabase);

  const t = params.get("t");
  if (!t) return NextResponse.json({ error: "Missing tournament" }, { status: 400 });

  if (params.get("mode") === "dashboard") {
    const { divisions, registrations } = await loadTournamentData(supabase, t);
    const rows = divisions.map((division) => {
      const categoryRegistrations = registrations.filter((registration) => registration.division_id === division.division_id);
      const waiting = categoryRegistrations.filter((registration) => registration.registration_status === "WAITING_LIST").length;
      const applications = categoryRegistrations.length - waiting;
      const paymentReview = categoryRegistrations.filter((registration) => registration.registration_status === "PAYMENT_SUBMITTED").length;
      const available = Math.max(0, Number(division.capacity || 0) - applications);
      return [division.name, division.capacity, applications, paymentReview, waiting, available ? available : "Full"];
    });
    const header = ["Category", "Capacity", "Applications", "Payment Review", "Waiting", "Available"];
    const csv = [header, ...rows].map((row) => row.map(cell).join(",")).join("\n");
    return new NextResponse("\uFEFF" + csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="backspin-dashboard-${t}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  }

  // Default tournament export: preserve the detailed registration spreadsheet format.
  const { registrations } = await loadTournamentData(supabase, t);
  const partnerIds = registrations
    .map((a) => (a.application_snapshot?.partner as { player_id?: string } | null | undefined)?.player_id || null)
    .filter((id): id is string => Boolean(id));

  const { data: partners, error: partnerError } = partnerIds.length
    ? await supabase.from("players").select("*").in("player_id", partnerIds)
    : { data: [], error: null };
  if (partnerError) throw partnerError;

  const partnerMap = new Map((partners || []).map((p) => [String(p.player_id), p as Record<string, unknown>]));
  const PROFILE_FIELDS = [
    "name","nickname","phone","email","date_of_birth","gender","occupation","medical_condition",
    "emergency_contact_name","emergency_contact_phone","line_id","instagram_id","regular_tennis_court",
    "tennis_experience_years","verification_status","level","level_method",
    "level_assessed_at","self_level","self_level_answered_at",
    ...SKILL_COLUMNS.map(([key]) => key),
  ] as const;

  const header = [
    "registration_id","tournament_id","division","format","category_level","category_fee",
    "registration_status","payment_status","eligibility_result","eligibility_reason",
    "preferred_competition_date","submitted_at","confirmed_at","admin_note","reject_reason",
    ...PROFILE_FIELDS.map((f) => `player_${f}`),
    "external_history_snapshot","eligibility_answers","skill_assessment",
    "partner_player_id","partner_name","partner_phone","partner_level",
  ];

  const rows = registrations.map((a) => {
    const profile = (a.profile_snapshot || {}) as Record<string, unknown>;
    const application = (a.application_snapshot || {}) as Record<string, unknown>;
    const partner = (application.partner || {}) as Record<string, unknown>;
    const partnerProfile = partner.player_id ? partnerMap.get(String(partner.player_id)) : undefined;
    return [
      a.registration_id,a.tournament_id,a.divisions?.name,a.divisions?.format,a.divisions?.level,a.divisions?.fee,
      a.registration_status,a.payment_status,a.eligibility_result,a.eligibility_reason,
      application.preferred_competition_date_label || application.preferred_competition_date,
      a.submitted_at,a.confirmed_at,a.admin_note,a.reject_reason,
      ...PROFILE_FIELDS.map((field) => field.startsWith("skill_")
        ? ((a.skill_assessment || {}) as Record<string, unknown>)[SKILL_COLUMNS.find(([skillKey]) => skillKey === field)?.[1] || ""]
        : profile[field]),
      a.external_history_snapshot,a.eligibility_answers,a.skill_assessment,
      partner.player_id || "",partner.name || "",partner.phone || "",
      partner.level ?? (partnerProfile?.level ?? ""),
    ];
  });

  const lines = [header.map(cell).join(","), ...rows.map((row) => row.map(cell).join(","))];
  return new NextResponse("\uFEFF" + lines.join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="backspin-registrations-${t}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
