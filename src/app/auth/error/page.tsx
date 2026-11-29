import Link from "next/link";
import LinkPending from "@/components/LinkPending";
import { Logo } from "@/components/Logo";
import { getI18n } from "@/lib/lang";

export default async function AuthErrorPage({ searchParams }: { searchParams: Promise<{ message?: string }> }) {
  const { message } = await searchParams;
  const { t } = await getI18n();
  return (
    <main className="wrap">
      <section className="card narrow center">
        <Logo />
        <h1>{t.authError.title}</h1>
        <p className="muted">{t.authError.desc}</p>
        {message && <div className="notice red">{message}</div>}
        <Link className="btn" href="/login"><LinkPending />
          {t.authError.back}
        </Link>
      </section>
    </main>
  );
}
