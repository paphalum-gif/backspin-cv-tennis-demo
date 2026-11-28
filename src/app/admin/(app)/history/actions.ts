"use server";

import { requireAdmin } from "@/lib/admin/server";
import { revalidatePath } from "next/cache";

export async function addChampion(formData: FormData) {
  const { supabase } = await requireAdmin();
  const playerId = String(formData.get("player_id") || "");
  const tournamentId = String(formData.get("tournament_id") || "");
  const divisionId = String(formData.get("division_id") || "");
  if (!playerId || !tournamentId || !divisionId) throw new Error("Player, tournament and category are required.");

  const { error } = await supabase.from("champion_history").insert({
    champion_player_id: playerId,
    tournament_id: tournamentId,
    division_id: divisionId,
    result_status: "CHAMPION",
    recorded_at: new Date().toISOString(),
  });
  if (error) throw error;
  revalidatePath("/admin/history");
}

export async function removeChampion(formData: FormData) {
  const { supabase } = await requireAdmin();
  const id = String(formData.get("champion_history_id") || "");
  if (!id) throw new Error("Champion record is required.");
  const { error } = await supabase.from("champion_history").delete().eq("champion_history_id", id);
  if (error) throw error;
  revalidatePath("/admin/history");
}
