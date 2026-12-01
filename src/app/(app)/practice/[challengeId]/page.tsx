import { notFound } from "next/navigation";
import { ChallengeRunner } from "@/components/practice/ChallengeRunner";
import { SQL_CHALLENGES } from "@/modules/skills/sql/challenges";

export function generateStaticParams() {
  return SQL_CHALLENGES.map((c) => ({ challengeId: c.id }));
}

export default async function ChallengePage({ params }: PageProps<"/practice/[challengeId]">) {
  const { challengeId } = await params;
  if (!SQL_CHALLENGES.some((c) => c.id === challengeId)) notFound();
  return <ChallengeRunner key={challengeId} id={challengeId} />;
}
