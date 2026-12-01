import type { Metadata } from "next";
import { InfoPage } from "@/components/landing/InfoPage";

export const metadata: Metadata = { title: "Terms · SkillSprint" };

export default function TermsPage() {
  return (
    <InfoPage title="Terms of Use" updated="December 2026">
      <p>
        <strong>Prototype notice:</strong> SkillSprint is in early development. These terms summarise how the product is meant to be used and are not yet a reviewed legal agreement.
      </p>
      <h2>Using SkillSprint</h2>
      <ul>
        <li>Keep your account details accurate and your password private.</li>
        <li>Use the platform for learning. Don&apos;t attempt to manipulate leagues, rankings or rewards.</li>
        <li>Be respectful in any shared space. Players can&apos;t interfere with each other&apos;s worlds, and events in the game are simulated.</li>
      </ul>
      <h2>Fair play</h2>
      <p>XP, resources, league points and rankings are calculated by fixed game rules from your learning activity. The AI mentor gives suggestions only and cannot change any score, reward or rank. Nothing can be purchased that improves your competitive position.</p>
      <h2>AI guidance</h2>
      <p>The AI Career Mentor can make mistakes. Treat its advice as guidance, and check important career or financial decisions with other sources.</p>
      <h2>Your content</h2>
      <p>You keep ownership of your project work. You can delete your mentor conversations and learning context at any time from the My Mentor page.</p>
    </InfoPage>
  );
}
