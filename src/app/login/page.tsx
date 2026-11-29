import LineLoginButton from "./LineLoginButton";
import { Logo } from "@/components/Logo";
import LangToggle from "@/components/LangToggle";
import { getI18n } from "@/lib/lang";

export default async function LoginPage() {
  const { lang, t } = await getI18n();
  return (
    <main className="wrap">
      <div className="corner-lang">
        <LangToggle lang={lang} />
      </div>
      <section className="card narrow center">
        <Logo />
        <h1>{t.login.title}</h1>
        <p className="muted">{t.login.desc}</p>
        <LineLoginButton text={t.login} />
        <p className="muted small">{t.login.note}</p>
      </section>
    </main>
  );
}
