import type { Metadata } from "next";
import { InfoPage } from "@/components/landing/InfoPage";

export const metadata: Metadata = { title: "About · SkillSprint" };

export default function AboutPage() {
  return (
    <InfoPage title="About SkillSprint">
      <p>SkillSprint helps people build practical skills through short challenges, real projects, friendly competition and personal guidance from an AI Career Mentor.</p>
      <p>Progress is visible: every correct answer earns materials that improve your own home in a shared village, from a simple shelter to a family home. Leagues reward correct, consistent learning rather than volume, and nothing you build is ever permanently taken away.</p>
      <h2>What&apos;s available today</h2>
      <ul>
        <li>SQL: seven learning paths, daily challenges and a scored retail analytics project.</li>
        <li>An AI Career Mentor that understands your progress and connects your skills to real industry use.</li>
        <li>SkillProof: a portfolio of what you can actually do.</li>
      </ul>
      <p>Python, Excel, Business Strategy and more are planned for future seasons.</p>
    </InfoPage>
  );
}
