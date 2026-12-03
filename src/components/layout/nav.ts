import {
  Award,
  BadgeCheck,
  Briefcase,
  FolderKanban,
  Home,
  House,
  Map,
  MessageCircleHeart,
  Mic,
  ShieldHalf,
  Swords,
  Target,
  Trophy,
  UserRound,
  Users,
  Zap,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  short: string;
  icon: LucideIcon;
}

/** The learning journey, in the order a learner moves through it. */
export const NAV: NavItem[] = [
  { href: "/dashboard", label: "Home", short: "Home", icon: Home },
  { href: "/world", label: "My World", short: "World", icon: House },
  { href: "/practice", label: "Practice Arena", short: "Practice", icon: Swords },
  { href: "/missions", label: "Real-World Missions", short: "Missions", icon: Target },
  { href: "/roadmap", label: "Career Roadmap", short: "Roadmap", icon: Map },
  { href: "/interviews", label: "Interview Arena", short: "Interviews", icon: Mic },
  { href: "/battles", label: "Live Battles", short: "Battles", icon: Zap },
  { href: "/teams", label: "Team Challenges", short: "Teams", icon: Users },
  { href: "/skillproof", label: "SkillProof", short: "SkillProof", icon: Award },
  { href: "/career-cards", label: "Career Cards", short: "Cards", icon: BadgeCheck },
  { href: "/mentor", label: "My Mentor", short: "Mentor", icon: MessageCircleHeart },
];

export const SECONDARY_NAV: NavItem[] = [
  { href: "/leagues", label: "Leagues", short: "Leagues", icon: Trophy },
  { href: "/projects", label: "Guided Projects", short: "Projects", icon: FolderKanban },
  { href: "/calamities", label: "Defence & Events", short: "Defence", icon: ShieldHalf },
  { href: "/profile", label: "Profile & Badges", short: "Profile", icon: UserRound },
];

/** Phones show the four most-used destinations; everything else is under "More". */
export const MOBILE_NAV: NavItem[] = ["/dashboard", "/practice", "/missions", "/mentor"].map((h) => NAV.find((n) => n.href === h)!);
export const MORE_ICON = Briefcase;

export const isActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);
