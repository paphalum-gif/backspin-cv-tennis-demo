import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin/server";
import { buildXlsx } from "@/lib/xlsx";

const PROFILE_COLUMNS = [
  "player_id",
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
  "external_history",
] as const;

const cell = (value: unknown) => {
  if (value === null || value === undefined) return "";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
};

export async function GET() {
  const { supabase } = await requireAdmin();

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
    [...PROFILE_COLUMNS],
    ...(players || []).map((p) => {
      const histories = historyByPlayer.get(String(p.player_id)) || [];
      const historyText = histories
        .map((h) =>
          [
            h.tournament_name,
            h.tournament_year,
            h.format,
            h.category_name,
            h.level,
            h.result,
            h.partner_name,
          ]
            .filter((x) => x !== null && x !== undefined && x !== "")
            .join(" | "),
        )
        .join(" || ");

      return PROFILE_COLUMNS.map((key) =>
        key === "external_history" ? historyText : cell((p as Record<string, unknown>)[key]),
      );
    }),
  ];

  const workbook = buildXlsx("Player History", rows);

  return new NextResponse(new Uint8Array(workbook), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="backspin-player-history.xlsx"',
      "Cache-Control": "no-store",
    },
  });
}
