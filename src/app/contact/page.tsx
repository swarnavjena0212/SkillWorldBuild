import type { Metadata } from "next";
import { InfoPage } from "@/components/landing/InfoPage";

export const metadata: Metadata = { title: "Contact · SkillSprint" };

export default function ContactPage() {
  return (
    <InfoPage title="Contact">
      <p>SkillSprint is currently a prototype, so there&apos;s no public support inbox yet.</p>
      <p>If you&apos;re testing the product, share feedback directly with the SkillSprint team. Inside the app, you can also rate any answer from your AI mentor with a thumbs up or down; that feedback is stored and reviewed to improve the mentor.</p>
    </InfoPage>
  );
}
