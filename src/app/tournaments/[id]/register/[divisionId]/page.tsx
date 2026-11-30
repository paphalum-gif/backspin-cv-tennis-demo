import { notFound, redirect } from "next/navigation";
import PlayerShell from "@/components/PlayerShell";
import { requirePlayer } from "@/lib/current-player";
import { missingProfileFields } from "@/lib/players";
import { getTournament, isRegistrationOpen, myEligibility } from "@/lib/tournaments";
import RegisterWizard, { type HistoryRow } from "./RegisterWizard";
import { getLang } from "@/lib/lang";

export default async function RegisterPage({ params }: { params: Promise<{ id: string; divisionId: string }> }) {
  const { id, divisionId } = await params;
  const { supabase, player } = await requirePlayer();
  const missing = missingProfileFields(player);
  if (missing.length) redirect(`/profile?missing=${missing.join(",")}`);

  const data = await getTournament(supabase, id);
  if (!data) notFound();
  const division = data.divisions.find((d) => d.division_id === divisionId);
  if (!division || !division.is_open || !isRegistrationOpen(data.tournament)) redirect(`/tournaments/${id}`);

  const { data: existing } = await supabase
    .from("registrations")
    .select("registration_id")
    .eq("main_player_id", player.player_id)
    .eq("division_id", divisionId)
    .neq("registration_status", "REJECTED")
    .maybeSingle();
  if (existing) redirect(`/applications/${existing.registration_id}`);
  if ((await myEligibility(supabase, id)).get(divisionId)?.result === "RED") redirect(`/tournaments/${id}`);

  const { data: history } = await supabase
    .from("external_tournament_history")
    .select("external_history_id,tournament_name,category_name,tournament_year,format,level,result")
    .eq("player_id", player.player_id)
    .eq("result", "Champion")
    .order("tournament_year", { ascending: false });

  const photoUrl = player.profile_photo_path
    ? (await supabase.storage.from("profile-photos").createSignedUrl(String(player.profile_photo_path), 3600)).data?.signedUrl ?? null
    : null;

  return (
    <PlayerShell>
      <RegisterWizard
        tournament={data.tournament}
        division={division}
        player={player}
        initialHistory={(history || []) as HistoryRow[]}
        photoUrl={photoUrl}
        lang={await getLang()}
      />
    </PlayerShell>
  );
}
