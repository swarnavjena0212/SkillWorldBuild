import { FolderKanban, Home, House, MessageCircleHeart, ShieldHalf, Swords, Trophy, UserRound, type LucideIcon } from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  short: string;
  icon: LucideIcon;
}

export const NAV: NavItem[] = [
  { href: "/dashboard", label: "Home", short: "Home", icon: Home },
  { href: "/world", label: "My World", short: "World", icon: House },
  { href: "/practice", label: "Practice Arena", short: "Arena", icon: Swords },
  { href: "/leagues", label: "Leagues", short: "Leagues", icon: Trophy },
  { href: "/projects", label: "Projects", short: "Projects", icon: FolderKanban },
  { href: "/mentor", label: "My Mentor", short: "Mentor", icon: MessageCircleHeart },
  { href: "/profile", label: "Skill Profile", short: "Profile", icon: UserRound },
];

export const SECONDARY_NAV: NavItem[] = [{ href: "/calamities", label: "Defence & Events", short: "Defence", icon: ShieldHalf }];

export const isActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);
