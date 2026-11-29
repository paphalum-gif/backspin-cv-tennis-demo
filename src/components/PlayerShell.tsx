import Link from "next/link";
import Image from "next/image";
import LangToggle from "@/components/LangToggle";
import { getLang, shellText } from "@/lib/lang";

export default async function PlayerShell({ children }: { children: React.ReactNode }) {
  const lang = await getLang();
  const t = shellText(lang);
  return (
    <>
      <header className="player-bar">
        <Link href="/" className="player-brand">
          <Image src="/logo.jpg" alt="Backspin" width={44} height={44} priority />
          <span>
            BACKSPIN <span className="sep">/</span> PLAYER
          </span>
        </Link>
        <div className="player-actions">
          <details className="account-menu">
            <summary className="pill">{t.signedIn}</summary>
            <div className="menu">
              <Link href="/applications">{t.applications}</Link>
              <Link href="/history">{t.history}</Link>
              <Link href="/profile">{t.profile}</Link>
              <form action="/auth/signout" method="post">
                <button type="submit">{t.signOut}</button>
              </form>
            </div>
          </details>
          <Link href="/" className="outline-btn">
            {t.tournaments}
          </Link>
          <LangToggle lang={lang} />
        </div>
      </header>
      <main className="page">{children}</main>
    </>
  );
}
