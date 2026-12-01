import { notFound } from "next/navigation";
import { LeagueDetail } from "@/components/leagues/LeagueDetail";
import { LEAGUE_TIERS } from "@/data/mock-leagues";
import type { LeagueTierId } from "@/types/game";

export function generateStaticParams() {
  return LEAGUE_TIERS.map((t) => ({ tier: t.id }));
}

export default async function LeagueTierPage({ params }: PageProps<"/leagues/[tier]">) {
  const { tier } = await params;
  if (!LEAGUE_TIERS.some((t) => t.id === tier)) notFound();
  return <LeagueDetail tierId={tier as LeagueTierId} />;
}
