import type { Metadata } from "next";
import { InfoPage } from "@/components/landing/InfoPage";

export const metadata: Metadata = { title: "Privacy Policy · SkillSprint" };

export default function PrivacyPage() {
  return (
    <InfoPage title="Privacy Policy" updated="December 2026">
      <p>
        <strong>Prototype notice:</strong> SkillSprint is in early development. This page describes how the current product handles your data and is not yet a reviewed legal policy.
      </p>
      <h2>What we collect</h2>
      <ul>
        <li>Account details: display name, email address and a securely hashed password. We never store your password in plain text.</li>
        <li>Learning preferences you choose: skills of interest, experience level, learning goal and daily time.</li>
        <li>Learning activity inside SkillSprint: challenge attempts (whether correct, which checks failed, hints used), skips and project submissions.</li>
        <li>Your avatar design, or an AI-generated illustration if you choose to create one from a photo.</li>
      </ul>
      <h2>What we don&apos;t collect</h2>
      <ul>
        <li>No screen, keystroke, browsing, location or device monitoring.</li>
        <li>Photos used to create an avatar are processed only for that purpose and are not stored. They are never made publicly accessible and are never used for face recognition, identity verification or biometric analysis.</li>
        <li>The camera is only switched on after you choose to take a photo and grant permission, and it is switched off as soon as you close the camera window.</li>
      </ul>
      <h2>Your AI mentor</h2>
      <p>The mentor uses your learning activity and preferences to personalise advice. From the My Mentor page you can inspect everything it knows about you, pause tracking at any time, and permanently clear your learning context and conversations.</p>
      <h2>Contact</h2>
      <p>Questions about privacy? See the Contact page.</p>
    </InfoPage>
  );
}
