import { cookies } from "next/headers";

export type PlayerLocale = "en" | "th";

export async function getPlayerLocale(): Promise<PlayerLocale> {
  const store = await cookies();
  return store.get("backspin-lang")?.value === "th" ? "th" : "en";
}
