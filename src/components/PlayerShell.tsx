import Link from "next/link";
import { LogoMark } from "@/components/Logo";

export default function PlayerShell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="player-bar">
        <Link href="/" className="player-brand">
          <LogoMark />
          <span>BACKSPIN</span>
        </Link>
        <nav>
          <Link href="/">Tournaments</Link>
          <Link href="/applications">My Applications</Link>
          <Link href="/history">History</Link>
          <Link href="/profile">Profile</Link>
          <form action="/auth/signout" method="post">
            <button type="submit">Sign out</button>
          </form>
        </nav>
      </header>
      <main className="page">{children}</main>
    </>
  );
}
