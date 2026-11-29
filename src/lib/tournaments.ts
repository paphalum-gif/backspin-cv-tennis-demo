import type { SupabaseClient } from "@supabase/supabase-js";
import type { Division, Tournament } from "@/lib/admin/types";

export type DivisionWithCount = Division & { active_count: number };

export const ACTIVE_STATUSES = ["SUBMITTED", "PAYMENT_REQUIRED", "PAYMENT_SUBMITTED", "CONFIRMED"];

export async function listOpenTournaments(db: SupabaseClient): Promise<Tournament[]> {
  const { data, error } = await db
    .from("tournaments")
    .select("*")
    .eq("status", "Open")
    .order("start_at", { ascending: true });
  if (error) throw error;
  return (data || []) as Tournament[];
}

export async function getTournament(db: SupabaseClient, id: string) {
  const [t, d, c] = await Promise.all([
    db.from("tournaments").select("*").eq("tournament_id", id).maybeSingle(),
    db.from("divisions").select("*").eq("tournament_id", id).order("sort_order"),
    db.rpc("division_availability", { p_tournament_id: id }),
  ]);
  if (t.error) throw t.error;
  if (d.error) throw d.error;
  if (c.error) throw c.error;
  if (!t.data) return null;
  const counts = new Map<string, number>(
    ((c.data || []) as { division_id: string; active_count: number }[]).map((x) => [x.division_id, x.active_count]),
  );
  const divisions = ((d.data || []) as Division[]).map((x) => ({ ...x, active_count: counts.get(x.division_id) ?? 0 }));
  return { tournament: t.data as Tournament, divisions };
}

export function isRegistrationOpen(t: Tournament, now = new Date()) {
  return t.status === "Open" && now >= new Date(t.registration_open_at) && now <= new Date(t.registration_close_at);
}

export const fmtDate = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Bangkok" }) : "—";

export const fmtDateTime = (iso: string | null | undefined) =>
  iso
    ? new Date(iso).toLocaleString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Bangkok",
      })
    : "—";

export const DEFAULT_RULES = [
  "Tournament Format & Rules",
  "• The tournament will be played in a Round Robin format, with each match consisting of one 6-game set.",
  "• If the score reaches 5–5, a 7-point tiebreak will determine the winner of the match.",
  "• If Deuce, Sudden Death (No-Ad Scoring) will apply. The next point decides the game, and the receiving player/team may choose the receiving side.",
  "• In Mixed Doubles, male players must serve to and receive from male players, while female players must serve to and receive from female players.",
  "• The player or team with the highest total points in each group will be declared the Champion, while the second-highest will be awarded Runner-up.",
  "• All matches will be played with two new Babolat tennis balls.",
  "• Players must complete check-in at least 1 hour before their scheduled match.",
  "• Any player arriving more than 15 minutes late will forfeit the match.",
  "• Matches will be officiated by officials certified by the Lawn Tennis Association of Thailand (LTAT).",
  "• All decisions made by the Tournament Organizer and Match Officials are final.",
].join("\n");

export const STATUS_LABEL: Record<string, string> = {
  SUBMITTED: "Submitted",
  PAYMENT_REQUIRED: "Payment Required",
  PAYMENT_SUBMITTED: "Payment Under Review",
  WAITING_LIST: "Waiting List",
  CONFIRMED: "Confirmed",
  REJECTED: "Rejected",
};

export const statusColor = (s: string) =>
  s === "CONFIRMED" ? "green" : s === "REJECTED" ? "red" : s === "WAITING_LIST" || s === "PAYMENT_REQUIRED" ? "yellow" : "blue";

export type Eligibility = { result: "RED" | "YELLOW"; reason: string };

/**
 * Signed-in player's eligibility per category. Returns an empty map if the
 * my_eligibility function is not deployed yet, so pages still render.
 */
export async function myEligibility(db: SupabaseClient, tournamentId: string) {
  const { data, error } = await db.rpc("my_eligibility", { p_tournament_id: tournamentId });
  const map = new Map<string, Eligibility>();
  if (error) return map;
  for (const row of (data || []) as { division_id: string; result: "RED" | "YELLOW"; reason: string }[]) {
    map.set(row.division_id, { result: row.result, reason: row.reason });
  }
  return map;
}
