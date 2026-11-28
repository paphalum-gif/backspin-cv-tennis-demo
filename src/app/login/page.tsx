import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isLineUser } from "@/lib/players";
import LineLoginButton from "./LineLoginButton";
import LanguageSwitcher from "@/components/LanguageSwitcher";

export default async function LoginPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user?.app_metadata?.role === "admin") {
    redirect("/admin");
  }

  if (user && isLineUser(user)) {
    // Existing LINE players are sent to the same player landing route.
    // / will then route complete profiles directly to /tournaments.
    redirect("/");
  }

  return (
    <main className="wrap">
      <section className="card narrow center auth-card">
        <LanguageSwitcher />
        <div className="logo">B</div>
        <div className="eyebrow">BACKSPIN PLAYER</div>
        <h1>Sign in with LINE</h1>
        <p className="muted">Use your LINE account to access Backspin Player.</p>
        <LineLoginButton />
        <p className="muted small">
          By continuing, you agree to Backspin&apos;s terms and privacy policy.
        </p>
      </section>
    </main>
  );
}
