import Link from "next/link";
import { redirect } from "next/navigation";
import PlayerShell from "@/components/PlayerShell";
import { requirePlayer } from "@/lib/current-player";
import { isProfileComplete } from "@/lib/players";

export default async function Home() {
  const { player } = await requirePlayer();

  if (!isProfileComplete(player)) redirect("/profile");

  return (
    <PlayerShell>
      <div className="hero">
        <div className="eyebrow">BACKSPIN PLAYER</div>
        <h1>Welcome, {String(player.nickname || player.name || "")}.</h1>
        <p>Your profile is ready. Browse tournaments and register for the competitions you want to play.</p>
        <div className="inline-actions">
          <Link className="btn light" href="/tournaments">View Tournaments</Link>
          <Link className="btn secondary" href="/applications">My Applications</Link>
        </div>
      </div>
      <div className="cards2">
        <div className="card">
          <div className="eyebrow">PROFILE</div>
          <h2>My Profile</h2>
          <p className="muted">Personal details and skill profile.</p>
          <Link className="btn secondary" href="/profile">Open Profile</Link>
        </div>
        <div className="card">
          <div className="eyebrow">HISTORY</div>
          <h2>Tournament History</h2>
          <p className="muted">View your past tournament results.</p>
          <Link className="btn secondary" href="/history">View History</Link>
        </div>
      </div>
      <form action="/auth/signout" method="post" style={{ marginTop: 24 }}>
        <button className="btn secondary" type="submit">Sign out</button>
      </form>
    </PlayerShell>
  );
}
