import { cookies } from "next/headers";
import { dict, type Lang } from "@/lib/i18n";

export type { Lang };

export async function getLang(): Promise<Lang> {
  return (await cookies()).get("lang")?.value === "th" ? "th" : "en";
}

/** Language and its dictionary for a server component. */
export async function getI18n() {
  const lang = await getLang();
  return { lang, t: dict(lang) };
}
