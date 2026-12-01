"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Camera, Info, Loader2, Palette, RefreshCw, ShieldCheck, Upload } from "lucide-react";
import { Logo } from "@/components/shared/Logo";
import { Button } from "@/components/shared/Button";
import { CameraModal } from "@/components/avatar/CameraModal";
import { AvatarCustomizer } from "@/components/avatar/AvatarCustomizer";
import { useGameStore } from "@/store/game-store";
import { useHydrated } from "@/store/use-hydrated";
import { useUi } from "@/store/ui-store";
import { generateAvatar } from "@/lib/avatar-service";
import { saveProfile } from "@/lib/session";
import { AVATAR_STYLES, DEFAULT_AVATAR, type AvatarConfig, type AvatarStyle } from "@/types/avatar";
import { cn } from "@/lib/utils";

type Step = "choose" | "confirm-upload" | "generating" | "customise";
const MAX_BYTES = 5 * 1024 * 1024;

function AvatarStudio() {
  const router = useRouter();
  const params = useSearchParams();
  const editing = params.get("edit") === "1";
  const hydrated = useHydrated();
  const { auth, profile, setAvatar } = useGameStore();
  const toast = useUi((u) => u.toast);
  const fileRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<Step>("choose");
  const [style, setStyle] = useState<AvatarStyle>("cartoon3d");
  const [cameraOpen, setCameraOpen] = useState(false);
  const [upload, setUpload] = useState<{ blob: Blob; url: string } | null>(null);
  const [config, setConfig] = useState<AvatarConfig>(profile.avatarConfig ?? DEFAULT_AVATAR);
  const [notice, setNotice] = useState<{ text: string; ai: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastPhoto, setLastPhoto] = useState<Blob | null>(null);
  // In-memory preview of the learner's photo, shown beside the designer so they can match features by eye.
  const [reference, setReference] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (hydrated && auth.status !== "authenticated") router.replace("/login");
  }, [hydrated, auth.status, router]);

  useEffect(
    () => () => {
      if (reference) URL.revokeObjectURL(reference);
    },
    [reference],
  );

  // Release any uploaded image preview when leaving the page.
  useEffect(
    () => () => {
      if (upload) URL.revokeObjectURL(upload.url);
    },
    [upload],
  );

  async function runGeneration(photo: Blob) {
    setStep("generating");
    setError(null);
    try {
      const result = await generateAvatar(photo, style);
      setConfig(result.config);
      setNotice({ text: result.message, ai: result.aiGenerated });
      setLastPhoto(result.aiGenerated ? photo : null); // keep in memory only for "regenerate" with a real model
      setReference(result.aiGenerated ? null : URL.createObjectURL(photo));
      setStep("customise");
    } catch (e) {
      setError(e instanceof Error ? e.message : "We couldn't create your avatar. Try again or design one without a photo.");
      setStep("choose");
    } finally {
      if (upload) URL.revokeObjectURL(upload.url);
      setUpload(null);
    }
  }

  function onFile(file: File | undefined) {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return setError("Please choose a JPG, PNG or WebP image.");
    if (file.size > MAX_BYTES) return setError("That image is larger than 5 MB. Please choose a smaller one.");
    setError(null);
    setUpload({ blob: file, url: URL.createObjectURL(file) });
    setStep("confirm-upload");
  }

  function choose(option: "camera" | "upload" | "design") {
    if (option === "camera") setCameraOpen(true);
    else if (option === "upload") fileRef.current?.click();
    else {
      setConfig({ ...config, style, image: undefined, source: "designed" });
      setNotice(null);
      setStep("customise");
    }
  }

  async function save() {
    setSaving(true);
    setReference(null);
    setAvatar(config);
    await saveProfile({ avatar: config, ...(editing ? {} : { onboarding_step: "preferences" }) });
    setLastPhoto(null);
    toast({ tone: "success", title: "Avatar saved", body: editing ? "Your new look is live across SkillSprint." : "Next, tell us what you'd like to learn." });
    router.push(editing ? "/profile" : useGameStore.getState().onboarded ? "/dashboard" : "/onboarding");
  }

  if (!hydrated || auth.status !== "authenticated") return <div className="min-h-screen bg-surface" />;

  return (
    <div className="min-h-screen bg-[#f5f4fb]">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-5">
        <Logo href={editing ? "/dashboard" : "/"} />
        {!editing && <span className="text-sm font-bold text-muted">Step 1 of 2</span>}
        {editing && (
          <Button variant="ghost" size="sm" onClick={() => router.push("/profile")} icon={<ArrowLeft className="h-4 w-4" />}>
            Back to profile
          </Button>
        )}
      </header>

      <main className="mx-auto max-w-5xl px-5 pb-16">
        <div className="mx-auto max-w-2xl text-center">
          <h1 className="text-4xl font-bold tracking-[-0.02em] sm:text-5xl">{editing ? "Update your avatar." : "Let's create your avatar."}</h1>
          <p className="mt-3 text-lg text-muted">Your avatar represents you in the SkillSprint world.</p>
        </div>

        {error && (
          <p className="mx-auto mt-6 max-w-xl rounded-2xl bg-rose-50 p-3 text-center text-sm font-semibold text-rose-700 ring-1 ring-rose-200" role="alert">
            {error}
          </p>
        )}

        <AnimatePresence mode="wait">
          {step === "choose" && (
            <motion.div key="choose" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-10">
              <div className="mx-auto mb-6 flex max-w-xl flex-wrap items-center justify-center gap-2">
                <span className="text-sm font-bold text-muted">Avatar style:</span>
                {AVATAR_STYLES.map((s) => (
                  <button key={s.id} onClick={() => setStyle(s.id)} className={cn("rounded-full px-3 py-1 text-sm font-semibold ring-1 transition", style === s.id ? "bg-night-900 text-white ring-night-900" : "bg-white ring-line hover:bg-surface")} aria-pressed={style === s.id}>
                    {s.label}
                  </button>
                ))}
              </div>
              <div className="grid gap-4 md:grid-cols-3">
                {([
                  { id: "camera", icon: Camera, title: "Take a photo", body: "Use your camera. We'll ask for permission first." },
                  { id: "upload", icon: Upload, title: "Upload a photo", body: "JPG, PNG or WebP up to 5 MB." },
                  { id: "design", icon: Palette, title: "Create without a photo", body: "Design your avatar from scratch." },
                ] as const).map((o) => (
                  <button key={o.title} onClick={() => choose(o.id)} className="group rounded-[28px] border border-line bg-white p-6 text-left shadow-soft transition hover:-translate-y-1 hover:border-violet-300 hover:shadow-lift">
                    <span className="grid h-12 w-12 place-items-center rounded-2xl bg-violet-50 text-violet-700 transition group-hover:bg-violet-600 group-hover:text-white">
                      <o.icon className="h-6 w-6" />
                    </span>
                    <p className="mt-4 font-display text-xl font-semibold">{o.title}</p>
                    <p className="mt-1 text-sm text-muted">{o.body}</p>
                  </button>
                ))}
              </div>
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => onFile(e.target.files?.[0] ?? undefined)} />
              <p className="mx-auto mt-6 flex max-w-xl items-start justify-center gap-2 text-center text-xs text-muted">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                Photos are only used to create your avatar. They aren&apos;t stored, aren&apos;t publicly accessible, and are never used for face recognition or identity checks.
              </p>
            </motion.div>
          )}

          {step === "confirm-upload" && upload && (
            <motion.div key="confirm" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mx-auto mt-10 max-w-sm rounded-[28px] bg-white p-6 text-center shadow-lift">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={upload.url} alt="Selected photo" className="mx-auto aspect-square w-60 rounded-full object-cover" />
              <p className="mt-4 font-semibold">Use this photo for your avatar?</p>
              <div className="mt-4 flex justify-center gap-2">
                <Button
                  variant="secondary"
                  onClick={() => {
                    URL.revokeObjectURL(upload.url);
                    setUpload(null);
                    setStep("choose");
                  }}
                >
                  Choose another
                </Button>
                <Button onClick={() => runGeneration(upload.blob)}>Use this photo</Button>
              </div>
            </motion.div>
          )}

          {step === "generating" && (
            <motion.div key="gen" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-16 flex flex-col items-center gap-3 text-muted" role="status">
              <Loader2 className="h-10 w-10 animate-spin text-violet-600" />
              <p className="font-semibold">Creating your avatar…</p>
            </motion.div>
          )}

          {step === "customise" && (
            <motion.div key="custom" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-10 rounded-[28px] bg-white p-6 shadow-soft sm:p-8">
              {notice && (
                <p className={cn("mb-6 flex gap-2 rounded-2xl p-3 text-sm ring-1", notice.ai ? "bg-emerald-50 text-emerald-900 ring-emerald-200" : "bg-sky-50 text-sky-900 ring-sky-200")} role="status">
                  <Info className="mt-0.5 h-4 w-4 shrink-0" />
                  {notice.text}
                </p>
              )}
              <AvatarCustomizer value={config} onChange={setConfig} reference={reference} onHideReference={() => setReference(null)} />
              <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-6">
                <div className="flex gap-2">
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setReference(null);
                      setStep("choose");
                    }}
                    icon={<ArrowLeft className="h-4 w-4" />}
                  >
                    Start over
                  </Button>
                  {lastPhoto && (
                    <Button variant="secondary" onClick={() => runGeneration(lastPhoto)} icon={<RefreshCw className="h-4 w-4" />}>
                      Regenerate from photo
                    </Button>
                  )}
                </div>
                <Button size="lg" onClick={save} disabled={saving} icon={saving ? <Loader2 className="h-5 w-5 animate-spin" /> : undefined}>
                  {editing ? "Save avatar" : "Save and continue"}
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <CameraModal
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onConfirm={(blob) => {
          setCameraOpen(false);
          void runGeneration(blob);
        }}
        onFallback={(to) => {
          if (to === "upload") fileRef.current?.click();
          else {
            setConfig({ ...config, style, image: undefined, source: "designed" });
            setStep("customise");
          }
        }}
      />
    </div>
  );
}

export default function AvatarPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-surface" />}>
      <AvatarStudio />
    </Suspense>
  );
}
