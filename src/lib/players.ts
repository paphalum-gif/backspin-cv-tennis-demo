import type { SupabaseClient, User } from "@supabase/supabase-js";

export type Player = {
  player_id: string;
  auth_user_id: string | null;
  name: string | null;
  email: string | null;
  phone: string | null;
  line_id: string | null;
  line_profile_photo_url: string | null;
  date_of_birth: string | null;
  gender: string | null;
  level: number | null;
  level_method: string | null;
  level_assessed_at: string | null;
  self_level: number | null;
  self_level_answered_at: string | null;
  level_evidence_path: string | null;
  [key: string]: unknown;
};

/** Find or recover the player row for the authenticated LINE user. */
export async function ensurePlayer(db: SupabaseClient, user: User): Promise<Player> {
  const { data, error } = await db.rpc("ensure_player_for_current_line_user");
  if (error) {
    console.error("[ensurePlayer] LINE player lookup failed", {
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
    });
    throw new Error(
      error.message
        ? `Unable to load player account (${error.code || "DB"}): ${error.message}`
        : "Unable to load player account.",
    );
  }

  const player = data as Player | null;
  if (!player) throw new Error("Player lookup returned no record.");
  if (player.auth_user_id !== user.id) {
    throw new Error("Authenticated LINE account was not linked to the returned player.");
  }
  return player;
}

/**
 * The player has saved the profile form at least once. Login and browsing only
 * need this, so a returning player lands on the home page.
 */
export function hasSavedProfile(p: Player) {
  return Boolean(p.phone && p.date_of_birth && p.gender);
}

/** Required for registration (some were added after launch), keyed by column. */
export const REQUIRED_PROFILE_FIELDS = [
  "phone",
  "date_of_birth",
  "gender",
  "line_id",
  "emergency_contact_name",
  "emergency_contact_phone",
] as const;
export type RequiredProfileField = (typeof REQUIRED_PROFILE_FIELDS)[number];

/** Required fields that are still empty. */
export function missingProfileFields(p: Player): RequiredProfileField[] {
  return REQUIRED_PROFILE_FIELDS.filter((f) => String(p[f] ?? "").trim() === "");
}

/** Every field required for registration is filled. Checked when registering. */
export function isProfileComplete(p: Player) {
  return missingProfileFields(p).length === 0;
}
