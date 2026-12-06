import Link from "next/link";
import Image from "next/image";
import LangToggle from "@/components/LangToggle";
import { getI18n } from "@/lib/lang";
import { requirePlayer } from "@/lib/current-player";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Player } from "@/lib/players";
import { getCachedSignedUrl } from "@/lib/storage-signed-url-cache";

const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");

export default async function PlayerShell({ children, player: suppliedPlayer, supabase: suppliedSupabase }: { children: React.ReactNode; player?: Player; supabase?: SupabaseClient }) {
  const { lang, t: d } = await getI18n();
  const session = suppliedPlayer && suppliedSupabase ? { player: suppliedPlayer, supabase: suppliedSupabase } : await requirePlayer();
  const { player, supabase } = session;
  const t = d.shell;
  const uploadedPhotoUrl = player.profile_photo_path
    ? await getCachedSignedUrl(supabase, "profile-photos", String(player.profile_photo_path), 3600, `player:${player.player_id}`)
    : null;
  const photoUrl = uploadedPhotoUrl || (typeof player.line_profile_photo_url === "string" ? player.line_profile_photo_url : null);
  const displayName = typeof player.name === "string" && player.name.trim() ? player.name : "Backspin Player";

  return (
    <>
      <header className="player-bar">
        <Link href="/" className="player-brand">
          <Image src="/logo.jpg" alt="Backspin" width={44} height={44} priority />
          <span>BACKSPIN <span className="sep">/</span> PLAYER</span>
        </Link>
        <div className="player-actions">
          <details className="account-menu">
            <summary className="pill account-summary">
              {photoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="account-avatar" src={photoUrl} alt="" />
              ) : (
                <span className="account-avatar account-avatar-fallback">{initials(displayName) || "B"}</span>
              )}
              <span className="account-copy">
                <b>{displayName}</b>
                <small>{d.common.level} {player.level != null ? Number(player.level).toFixed(1) : "—"}</small>
              </span>
            </summary>
            <div className="menu">
              <Link href="/applications">{t.applications}</Link>
              <Link href="/history">{t.history}</Link>
              <Link href="/profile">{t.profile}</Link>
              <form action="/auth/signout" method="post">
                <button type="submit">{t.signOut}</button>
              </form>
            </div>
          </details>
          <Link href="/" className="outline-btn">{t.tournaments}</Link>
          <LangToggle lang={lang} />
        </div>
      </header>
      <main className="page">{children}</main>
    </>
  );
}
