import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { loadTournamentData } from "@/lib/admin/server";

const cell = (value: unknown) => `"${String(value ?? "").replaceAll('"', '""')}"`;

export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.app_metadata?.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const tournamentId = new URL(request.url).searchParams.get("t");
  if (!tournamentId) {
    return NextResponse.json({ error: "Missing tournament" }, { status: 400 });
  }

  const { divisions, registrations } = await loadTournamentData(supabase, tournamentId);
  const rows = divisions.map((division) => {
    const categoryRegistrations = registrations.filter((registration) => registration.division_id === division.division_id);
    const waiting = categoryRegistrations.filter((registration) => registration.registration_status === "WAITING_LIST").length;
    const applications = categoryRegistrations.length - waiting;
    const paymentReview = categoryRegistrations.filter((registration) => registration.registration_status === "PAYMENT_SUBMITTED").length;
    const available = Math.max(0, Number(division.capacity || 0) - applications);

    return [
      division.name,
      division.capacity,
      applications,
      paymentReview,
      waiting,
      available ? available : "Full",
    ];
  });

  const header = ["Category", "Capacity", "Applications", "Payment Review", "Waiting", "Available"];
  const csv = [header, ...rows].map((row) => row.map(cell).join(",")).join("\n");

  return new NextResponse("\uFEFF" + csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="backspin-dashboard-${tournamentId}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
