"use client";

import { useState } from "react";
import Spinner from "@/components/Spinner";
import { createClient } from "@/lib/supabase/client";
import { dict, type Lang } from "@/lib/i18n";

export default function LineLoginButton({ lang }: { lang: Lang }) {
  const text = dict(lang).login;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function login() {
    setBusy(true);
    setError(null);
    const supabase = createClient();
    // Clear any stale/deleted Player session before starting a fresh LINE OAuth flow.
    await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "custom:line",
      options: {
        scopes: "openid profile email",
        redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL || window.location.origin}/auth/callback`,
      },
    });
    if (error) {
      setError(error.message);
      setBusy(false);
    }
    // On success the browser is redirected to LINE.
  }

  return (
    <>
      <button className="btn line" onClick={login} disabled={busy}>
        {busy ? <><Spinner />{text.opening}</> : text.button}
      </button>
      {error && (
        <div className="notice red">
          {text.startError} {error}
        </div>
      )}
    </>
  );
}
