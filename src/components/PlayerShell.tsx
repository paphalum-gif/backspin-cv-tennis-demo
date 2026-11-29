import Link from "next/link";

export default function PlayerShell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="player-bar">
        <Link href="/" className="player-brand">
          <span className="logo">B</span>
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
