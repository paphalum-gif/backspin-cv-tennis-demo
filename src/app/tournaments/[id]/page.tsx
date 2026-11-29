import { notFound, redirect } from "next/navigation";
import PlayerShell from "@/components/PlayerShell";
import TournamentView from "@/components/TournamentView";
import { requirePlayer } from "@/lib/current-player";
import { isProfileComplete } from "@/lib/players";
import { getTournament } from "@/lib/tournaments";

export default async function TournamentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, player } = await requirePlayer();
  if (!isProfileComplete(player)) redirect("/profile");
  const data = await getTournament(supabase, id);
  if (!data || data.tournament.status !== "Open") notFound();
  return (
    <PlayerShell>
      <TournamentView supabase={supabase} player={player} tournament={data.tournament} divisions={data.divisions} />
    </PlayerShell>
  );
}
