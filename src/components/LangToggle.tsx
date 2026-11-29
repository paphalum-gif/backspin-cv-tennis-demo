"use client";

import { useRouter } from "next/navigation";
import type { Lang } from "@/lib/lang";

export default function LangToggle({ lang }: { lang: Lang }) {
  const router = useRouter();
  function set(next: Lang) {
    if (next === lang) return;
    document.cookie = `lang=${next}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  }
  return (
    <div className="lang-toggle" role="group" aria-label="Language">
      {(["th", "en"] as const).map((l) => (
        <button key={l} type="button" className={l === lang ? "on" : ""} aria-pressed={l === lang} onClick={() => set(l)}>
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
