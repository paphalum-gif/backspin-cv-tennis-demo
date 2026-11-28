import { redirect } from "next/navigation";
import { requirePlayer } from "@/lib/current-player";
import { isPersonalProfileComplete, isProfileComplete } from "@/lib/players";

export default async function Home() {
  const { player } = await requirePlayer();

  // Player landing is the tournament page, matching the HTML reference.
  // Only incomplete profiles are sent through profile setup.
  if (isProfileComplete(player)) redirect("/tournaments");
  if (isPersonalProfileComplete(player)) redirect("/profile/skill");
  redirect("/profile");
}
