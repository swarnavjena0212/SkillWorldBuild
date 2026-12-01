import type { Metadata, Viewport } from "next";
import { Fredoka, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { Toaster } from "@/components/shared/Toaster";
import { Celebration } from "@/components/shared/Celebration";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({ variable: "--font-jakarta", subsets: ["latin"] });
const fredoka = Fredoka({ variable: "--font-fredoka", subsets: ["latin"], weight: ["500", "600", "700"] });
const jetbrains = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "SkillSprint: Learn Skills. Build Your World.",
  description: "A competitive skill-building game. Solve real challenges, climb weekly leagues and grow your own world.",
};

export const viewport: Viewport = {
  themeColor: "#0f1238",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${jakarta.variable} ${fredoka.variable} ${jetbrains.variable} h-full antialiased`}>
      <body className="min-h-full">
        {children}
        <Toaster />
        <Celebration />
      </body>
    </html>
  );
}
