import type { PersonaId } from "@/types/state";

/** Authentication is accessed only through this interface, so a hosted provider can replace it later. */
export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  isDemo: boolean;
}

export interface RegisterInput {
  displayName: string;
  email: string;
  password: string;
  acceptedTerms: boolean;
}

export interface LoginInput {
  email: string;
  password: string;
  remember: boolean;
}

export interface DemoInput {
  persona: PersonaId;
  displayName: string;
  profile: Record<string, unknown>;
  events: { type: string; payload: Record<string, unknown>; occurred_at?: string }[];
}

export interface AuthService {
  /** "server": FastAPI with hashed passwords and httpOnly sessions. "local": browser-only development fallback. */
  readonly mode: "server" | "local";
  register(input: RegisterInput): Promise<AuthUser>;
  login(input: LoginInput): Promise<AuthUser>;
  logout(): Promise<void>;
  me(): Promise<AuthUser | null>;
  demo(input: DemoInput): Promise<AuthUser>;
  requestPasswordReset(email: string): Promise<string>;
}
