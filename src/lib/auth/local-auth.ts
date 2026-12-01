"use client";

import type { AuthService, AuthUser, DemoInput, LoginInput, RegisterInput } from "./types";

/**
 * DEVELOPMENT FALLBACK, used only when the backend isn't running.
 *
 * Accounts live in this browser's storage. Passwords are hashed with PBKDF2-SHA256 (Web Crypto,
 * random salt) and never stored in plaintext. This is still NOT production-secure: anything in the
 * browser can be read or modified by scripts on the page. Run the FastAPI backend for real auth.
 */

const USERS_KEY = "skillsprint-dev-users";
const SESSION_KEY = "skillsprint-dev-session";
const ITERATIONS = 210_000;

interface StoredUser {
  id: string;
  email: string;
  displayName: string;
  salt: string;
  hash: string;
}

const b64 = (buf: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(buf)));

async function derive(password: string, saltB64: string): Promise<string> {
  const salt = Uint8Array.from(atob(saltB64), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: ITERATIONS }, key, 256);
  return b64(bits);
}

function readUsers(): Record<string, StoredUser> {
  try {
    return JSON.parse(localStorage.getItem(USERS_KEY) ?? "{}");
  } catch {
    return {};
  }
}

function setSession(user: AuthUser, remember: boolean) {
  const data = JSON.stringify(user);
  (remember ? localStorage : sessionStorage).setItem(SESSION_KEY, data);
  (remember ? sessionStorage : localStorage).removeItem(SESSION_KEY);
  // Non-sensitive marker so the route proxy can redirect signed-out visitors.
  document.cookie = `ss_local=1; path=/; SameSite=Lax${remember ? "; max-age=2592000" : ""}`;
}

export const localAuth: AuthService = {
  mode: "local",
  async register(i: RegisterInput) {
    const users = readUsers();
    const email = i.email.trim().toLowerCase();
    if (users[email]) throw new Error("An account with this email already exists");
    const salt = b64(crypto.getRandomValues(new Uint8Array(16)));
    const stored: StoredUser = { id: crypto.randomUUID().replaceAll("-", ""), email, displayName: i.displayName.trim(), salt, hash: await derive(i.password, salt) };
    users[email] = stored;
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
    const user = { id: stored.id, email, displayName: stored.displayName, isDemo: false };
    setSession(user, false);
    return user;
  },
  async login(i: LoginInput) {
    const email = i.email.trim().toLowerCase();
    const stored = readUsers()[email];
    if (!stored || (await derive(i.password, stored.salt)) !== stored.hash) throw new Error("Email or password is incorrect");
    const user = { id: stored.id, email, displayName: stored.displayName, isDemo: false };
    setSession(user, i.remember);
    return user;
  },
  async logout() {
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
    document.cookie = "ss_local=; path=/; max-age=0";
  },
  async me() {
    const raw = sessionStorage.getItem(SESSION_KEY) ?? localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  },
  async demo(i: DemoInput) {
    const user = { id: `demo-${i.persona}`, email: `demo-${i.persona}@skillsprint.demo`, displayName: i.displayName, isDemo: true };
    setSession(user, false);
    return user;
  },
  async requestPasswordReset() {
    return "Password reset needs the SkillSprint backend with email delivery configured. In local development mode no email can be sent.";
  },
};
