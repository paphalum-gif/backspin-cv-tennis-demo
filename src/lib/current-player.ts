import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ensurePlayer } from "@/lib/players";

/** For server pages behind login: returns the signed-in user and their player row. */
export const requirePlayer = cache(async function requirePlayer() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  // A deleted/invalid Supabase auth user can leave a stale browser session.
  // Treat that session as signed out instead of trying to provision a Player
  // with an auth_user_id that no longer exists.
  if (authError || !user) redirect("/login");
  const player = await ensurePlayer(supabase, user);
  return { supabase, user, player };
});
