"use client";

import { create } from "zustand";
import type { Reward } from "@/types/game";
import { uid } from "@/lib/utils";

export type ToastTone = "success" | "info" | "warning" | "reward";

export interface Toast {
  id: string;
  title: string;
  body?: string;
  tone: ToastTone;
}

export interface RewardCelebration {
  title: string;
  subtitle: string;
  reward: Partial<Reward> & { leaguePoints?: number };
  levelUp?: number | null;
  badges?: string[];
}

interface UiState {
  toasts: Toast[];
  celebration: RewardCelebration | null;
  toast: (t: Omit<Toast, "id">) => void;
  dismiss: (id: string) => void;
  celebrate: (c: RewardCelebration) => void;
  closeCelebration: () => void;
}

export const useUi = create<UiState>()((set, get) => ({
  toasts: [],
  celebration: null,
  toast: (t) => {
    const id = uid();
    set({ toasts: [...get().toasts, { ...t, id }].slice(-4) });
    setTimeout(() => get().dismiss(id), 4200);
  },
  dismiss: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
  celebrate: (c) => set({ celebration: c }),
  closeCelebration: () => set({ celebration: null }),
}));
