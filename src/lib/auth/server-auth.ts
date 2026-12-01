"use client";

import { api, ApiError } from "@/lib/api";
import type { AuthService, AuthUser, DemoInput, LoginInput, RegisterInput } from "./types";

interface UserOut {
  id: string;
  email: string;
  display_name: string;
  is_demo: boolean;
}

const toUser = (u: UserOut): AuthUser => ({ id: u.id, email: u.email, displayName: u.display_name, isDemo: u.is_demo });

/** Talks to the FastAPI auth endpoints. Passwords are hashed server-side; the session is an httpOnly cookie. */
export const serverAuth: AuthService = {
  mode: "server",
  async register(i: RegisterInput) {
    return toUser(await api<UserOut>("/api/auth/register", { body: { display_name: i.displayName, email: i.email, password: i.password, accepted_terms: i.acceptedTerms } }));
  },
  async login(i: LoginInput) {
    return toUser(await api<UserOut>("/api/auth/login", { body: { email: i.email, password: i.password, remember: i.remember } }));
  },
  async logout() {
    await api("/api/auth/logout", { method: "POST" }).catch(() => undefined);
  },
  /** null only when the server says the session is invalid; network/server errors are thrown. */
  async me() {
    try {
      return toUser(await api<UserOut>("/api/auth/me"));
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) return null;
      throw e;
    }
  },
  async demo(i: DemoInput) {
    return toUser(await api<UserOut>("/api/auth/demo", { body: { persona: i.persona, display_name: i.displayName, profile: i.profile, events: i.events } }));
  },
  async requestPasswordReset(email: string) {
    return (await api<{ message: string }>("/api/auth/forgot-password", { body: { email } })).message;
  },
};
