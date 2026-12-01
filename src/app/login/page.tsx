import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/AuthForm";

export const metadata: Metadata = { title: "Log in · SkillSprint" };

export default function LoginPage() {
  return <AuthForm mode="login" />;
}
