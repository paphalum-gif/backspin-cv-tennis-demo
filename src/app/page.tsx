import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ensurePlayer, hasSavedProfile, type Player } from "@/lib/players";
import PlayerShell from "@/components/PlayerShell";
import LinkPending from "@/components/LinkPending";
import TournamentView from "@/components/TournamentView";
import { fmtDate, getTournament, isRegistrationOpen, listOpenTournaments } from "@/lib/tournaments";
import { getI18n } from "@/lib/lang";
import { getNoTournamentImageUrl } from "@/lib/site-settings";
import { getCachedSignedUrls } from "@/lib/storage-signed-url-cache";

function TournamentListBanner({ url, name }: { url: string | null; name: string }) {
  if (!url) return null;
  return <div className="tournament-list-banner"><img src={url} alt={name} /></div>;
}

export default async function Home() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  // Do not bootstrap a Player from a stale/deleted Supabase auth session.
  if (authError || !user) redirect("/login");
  const { lang, t } = await getI18n();

  let player: Player;
  try {
    player = await ensurePlayer(supabase, user);
  } catch (e) {
    const errorMessage =
      e instanceof Error
        ? e.message
        : typeof e === "object" && e !== null && "message" in e
          ? String((e as { message?: unknown }).message || "Unknown account error")
          : String(e || "Unknown account error");
    console.error("[home] Player account bootstrap failed", { errorMessage });
    return (
      <main className="wrap">
        <section className="card narrow center">
          <h1>{t.home.loadErrorTitle}</h1>
          <div className="notice red">
            {t.home.loadError}{" "}
            {errorMessage}
          </div>
        </section>
      </main>
    );
  }

  if (!hasSavedProfile(player)) redirect("/profile");

  // Only show tournaments that are actually open for registration.
  // "Open" tournament status alone is not enough.
  const tournaments = await listOpenTournaments(supabase);
  const bannerPaths = [...new Set(tournaments.map((x) => x.banner_path).filter((x): x is string => Boolean(x)))];
  const bannerUrls = new Map<string, string>();
  if (bannerPaths.length) {
    const cachedUrls = await getCachedSignedUrls(supabase, "tournament-banners", bannerPaths, 3600, "shared-banners");
    for (const [path, url] of cachedUrls) bannerUrls.set(path, url);
  }
  const noTournamentImageUrl = tournaments.length ? null : await getNoTournamentImageUrl(supabase);

  if (tournaments.length === 1) {
    const data = await getTournament(supabase, tournaments[0].tournament_id);
    if (data) {
      return (
        <PlayerShell player={player} supabase={supabase}>
          <TournamentView supabase={supabase} player={player} tournament={data.tournament} divisions={data.divisions} />
        </PlayerShell>
      );
    }
  }

  return (
    <PlayerShell player={player} supabase={supabase}>
      <div className="eyebrow">{t.home.eyebrow}</div>
      <h1>{t.home.title}</h1>
      {tournaments.length ? (
        <div className="stack">
          {tournaments.map((x) => (
            <Link key={x.tournament_id} href={`/tournaments/${x.tournament_id}`} className="card card-link">
              <LinkPending />
              <TournamentListBanner url={x.banner_path ? bannerUrls.get(x.banner_path) ?? null : null} name={x.name} />
              <h2 style={{ margin: "0 0 6px" }}>{x.name}</h2>
              <p className="muted" style={{ margin: 0 }}>
                {fmtDate(x.start_at, lang)}–{fmtDate(x.end_at, lang)} · {x.venue || "Backspin Tennis Club"}
              </p>
              <p className="small muted">
                {isRegistrationOpen(x) ? t.home.regCloses(fmtDate(x.registration_close_at, lang)) : t.home.regNotOpen}
              </p>
            </Link>
          ))}
        </div>
      ) : (
        <div className="card wide center no-tournament-card">
          <img src={noTournamentImageUrl ?? "/no-tournament.svg"} alt={t.home.noneTitle} className="no-tournament-image" />
          <h2>{t.home.noneTitle}</h2>
          <p className="muted">{t.home.noneDesc}</p>
        </div>
      )}
    </PlayerShell>
  );
}
