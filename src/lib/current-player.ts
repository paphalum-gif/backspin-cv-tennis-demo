import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ensurePlayer, isLineUser } from "@/lib/players";

/**
 * Player-only guard.
 * Admins use the separate email/password Admin auth flow and must never
 * be provisioned as player records or render Player pages.
 */
export async function requirePlayer() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  if (user.app_metadata?.role === "admin") {
    redirect("/admin");
  }

  if (!isLineUser(user)) {
    redirect("/login?error=line_required");
  }

  const player = await ensurePlayer(supabase, user);
  return { supabase, user, player };
}
