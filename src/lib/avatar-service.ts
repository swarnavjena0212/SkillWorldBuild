"use client";

import { api } from "@/lib/api";
import { isServerMode } from "@/lib/session";
import { randomAvatar, type AvatarConfig, type AvatarStyle } from "@/types/avatar";

export interface AvatarResult {
  config: AvatarConfig;
  /** true only when a configured AI image service actually transformed the photo. */
  aiGenerated: boolean;
  message: string;
}

/**
 * Sends a confirmed photo to the backend avatar service. Without a configured image model the
 * backend discards the photo unprocessed, and we say so plainly instead of pretending.
 */
export async function generateAvatar(photo: Blob, style: AvatarStyle): Promise<AvatarResult> {
  if (!isServerMode()) {
    return {
      config: { ...randomAvatar(style), source: "photo-illustrated" },
      aiGenerated: false,
      message: "AI avatar generation isn't available in local development mode, so your photo was not processed or saved. It's shown next to the designer on this screen only, so you can match your face shape, skin tone, hair and features by eye.",
    };
  }
  const form = new FormData();
  form.append("style", style);
  form.append("photo", photo, "photo.jpg");
  const res = await api<{ mode: "ai" | "illustrated"; image: string | null; message: string }>("/api/avatar/generate", { form });
  if (res.mode === "ai" && res.image) {
    return { config: { ...randomAvatar(style), source: "photo-ai", image: res.image }, aiGenerated: true, message: res.message };
  }
  return { config: { ...randomAvatar(style), source: "photo-illustrated" }, aiGenerated: false, message: res.message };
}
