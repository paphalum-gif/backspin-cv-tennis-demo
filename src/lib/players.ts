import type { SupabaseClient, User } from "@supabase/supabase-js";

export type Player = {
  player_id: string;
  auth_user_id: string | null;
  name: string | null;
  email: string | null;
  phone: string | null;
  line_id: string | null;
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

export type LineIdentity = {
  lineId: string | null;
  name: string;
  picture: string | null;
  email: string | null;
};

type Bag = Record<string, string | undefined>;

export function lineIdentity(user: User): LineIdentity {
  const identity = (user.identities || []).find(
    (x) => x.provider === "line" || x.provider === "custom:line",
  );
  const d = (identity?.identity_data || {}) as Bag;
  const m = (user.user_metadata || {}) as Bag;
  return {
    lineId: d.sub || d.userId || m.sub || m.userId || null,
    name: d.name || d.displayName || m.name || m.display_name || m.full_name || user.email || "Backspin Player",
    picture: d.picture || d.pictureUrl || m.picture || m.avatar_url || null,
    email: d.email || user.email || m.email || null,
  };
}

async function syncPlayerIdentity(db: SupabaseClient, player: Player, line: LineIdentity): Promise<Player> {
  if (line.lineId) {
    const { data: identity, error: ie } = await db
      .from("player_identities")
      .select("player_identity_id,player_id")
      .eq("provider", "line")
      .eq("provider_subject", line.lineId)
      .maybeSingle();
    if (ie) throw ie;
    if (identity && identity.player_id !== player.player_id) {
      throw new Error("This LINE account is already linked to another Backspin player.");
    }
    if (!identity) {
      const { error: ce } = await db
        .from("player_identities")
        .insert({ player_id: player.player_id, provider: "line", provider_subject: line.lineId });
      if (ce) throw ce;
    }
  }

  // players.line_id is the LINE ID the player types in; the LINE user ID (sub) lives in player_identities only.
  const patch: Partial<Player> = {};
  if (line.email && !player.email) patch.email = line.email;
  if (line.picture && line.picture !== player.line_profile_photo_url) patch.line_profile_photo_url = line.picture;
  if (Object.keys(patch).length === 0) return player;

  const { data, error } = await db
    .from("players")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("player_id", player.player_id)
    .select("*")
    .single();
  if (error) throw error;
  return data as Player;
}

/** Find or create the player row for the signed-in user. Runs under player RLS. */
export async function ensurePlayer(db: SupabaseClient, user: User): Promise<Player> {
  const line = lineIdentity(user);

  const { data: existing, error: ee } = await db
    .from("players")
    .select("*")
    .eq("auth_user_id", user.id)
    .maybeSingle();
  if (ee) throw ee;
  if (existing) return syncPlayerIdentity(db, existing as Player, line);

  if (line.lineId) {
    // This LINE account is already linked to a player (identities are readable for own players only).
    const { data: identity, error: ie } = await db
      .from("player_identities")
      .select("players(*)")
      .eq("provider", "line")
      .eq("provider_subject", line.lineId)
      .maybeSingle();
    if (ie) throw ie;
    const linked = (identity as { players: Player | null } | null)?.players;
    if (linked) {
      if (linked.auth_user_id !== user.id) {
        throw new Error("This LINE account is already linked to another Backspin player.");
      }
      return syncPlayerIdentity(db, linked, line);
    }
  }

  const { data, error } = await db
    .from("players")
    .insert({
      auth_user_id: user.id,
      name: line.name,
      email: line.email,
      profile_photo_path: null,
      verification_status: "Unverified",
    })
    .select("*")
    .single();
  if (error) throw error;
  return syncPlayerIdentity(db, data as Player, line);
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
