import Link from "next/link";
import LanguageSwitcher from "./LanguageSwitcher";

export default function PlayerShell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="player-bar">
        <Link href="/" className="player-brand">
          <span className="logo">B</span>
          <span>BACKSPIN / PLAYER</span>
        </Link>
        <nav>
          <span className="pill">Player signed in</span>
          <Link href="/tournaments">Tournaments</Link>
          <Link href="/applications">My Applications</Link>
          <Link href="/profile">Profile</Link>
          <LanguageSwitcher />
        </nav>
      </header>
      <main className="page">{children}</main>
    </>
  );
}
