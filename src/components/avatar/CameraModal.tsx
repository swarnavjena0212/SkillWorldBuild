"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Camera, CameraOff, Loader2, RotateCcw, ShieldCheck, Upload, X } from "lucide-react";
import { Button } from "@/components/shared/Button";

type Phase = "intro" | "requesting" | "live" | "captured" | "error";

interface Props {
  open: boolean;
  onClose: () => void;
  /** Called with the confirmed photo. It lives only in memory and is never persisted. */
  onConfirm: (photo: Blob) => void;
  onFallback: (to: "upload" | "design") => void;
}

export function CameraModal({ open, onClose, onConfirm, onFallback }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [phase, setPhase] = useState<Phase>("intro");
  const [error, setError] = useState("");
  const [shot, setShot] = useState<{ blob: Blob; url: string } | null>(null);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  const discardShot = useCallback(() => {
    setShot((s) => {
      if (s) URL.revokeObjectURL(s.url);
      return null;
    });
  }, []);

  const close = useCallback(() => {
    stopCamera();
    discardShot();
    setPhase("intro");
    onClose();
  }, [stopCamera, discardShot, onClose]);

  // Always release the camera on unmount, page hide or tab switch.
  useEffect(() => {
    const hide = () => document.visibilityState === "hidden" && stopCamera();
    window.addEventListener("pagehide", stopCamera);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.removeEventListener("pagehide", stopCamera);
      document.removeEventListener("visibilitychange", hide);
      stopCamera();
    };
  }, [stopCamera]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  async function startCamera() {
    setError("");
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setError("Camera access isn't available in this browser or connection. You can upload a photo or design an avatar instead.");
      setPhase("error");
      return;
    }
    setPhase("requesting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 720 }, height: { ideal: 720 } }, audio: false });
      streamRef.current = stream;
      setPhase("live");
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => undefined);
        }
      });
    } catch (e) {
      const name = e instanceof DOMException ? e.name : "";
      setError(
        name === "NotAllowedError"
          ? "Camera permission was declined. That's fine. You can allow it in your browser settings, or upload a photo instead."
          : name === "NotFoundError" || name === "OverconstrainedError"
            ? "We couldn't find a camera on this device."
            : name === "NotReadableError"
              ? "Your camera is being used by another app. Close it and try again."
              : "We couldn't start the camera.",
      );
      setPhase("error");
    }
  }

  function capture() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const size = Math.min(video.videoWidth, video.videoHeight);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 640;
    const ctx = canvas.getContext("2d")!;
    // Mirror to match the preview and crop to a centred square.
    ctx.translate(640, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, (video.videoWidth - size) / 2, (video.videoHeight - size) / 2, size, size, 0, 0, 640, 640);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        setShot({ blob, url: URL.createObjectURL(blob) });
        setPhase("captured");
        stopCamera(); // camera off while reviewing
      },
      "image/jpeg",
      0.9,
    );
  }

  function retake() {
    discardShot();
    void startCamera();
  }

  function confirm() {
    if (!shot) return;
    const blob = shot.blob;
    stopCamera();
    discardShot();
    setPhase("intro");
    onConfirm(blob);
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[80] grid place-items-center bg-night-950/60 p-4 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close}>
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Take a photo"
            className="w-full max-w-md rounded-[28px] bg-white p-6 shadow-lift"
            initial={{ scale: 0.95, y: 10 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.97, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-semibold">Take a photo</h2>
              <button onClick={close} className="grid h-9 w-9 place-items-center rounded-xl text-muted hover:bg-surface hover:text-ink" aria-label="Cancel">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="relative mx-auto mt-5 grid aspect-square w-full max-w-[300px] place-items-center overflow-hidden rounded-full bg-surface ring-4 ring-violet-100">
              {(phase === "live" || phase === "requesting") && <video ref={videoRef} className="h-full w-full -scale-x-100 object-cover" playsInline muted aria-label="Camera preview" />}
              {phase === "captured" && shot && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={shot.url} alt="Your captured photo" className="h-full w-full object-cover" />
              )}
              {phase === "requesting" && (
                <span className="absolute inset-0 grid place-items-center bg-white/70 text-sm font-semibold text-muted">
                  <span className="flex items-center gap-2">
                    <Loader2 className="h-5 w-5 animate-spin" /> Waiting for permission…
                  </span>
                </span>
              )}
              {phase === "intro" && <Camera className="h-14 w-14 text-violet-300" />}
              {phase === "error" && <CameraOff className="h-14 w-14 text-muted/60" />}
            </div>

            <div className="mt-5 text-center text-sm text-muted">
              {phase === "intro" && <p>Centre your face in the circle with soft, even light. Your browser will ask for camera permission when you start.</p>}
              {phase === "live" && <p>Looking good. Capture when you&apos;re ready.</p>}
              {phase === "captured" && <p className="font-semibold text-ink">Use this photo for your avatar?</p>}
              {phase === "error" && (
                <p className="rounded-2xl bg-amber-50 p-3 text-amber-900 ring-1 ring-amber-200" role="alert">
                  {error}
                </p>
              )}
            </div>

            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {phase === "intro" && (
                <Button onClick={startCamera} icon={<Camera className="h-4 w-4" />}>
                  Start camera
                </Button>
              )}
              {phase === "live" && (
                <Button variant="gold" size="lg" onClick={capture} icon={<Camera className="h-5 w-5" />}>
                  Capture photo
                </Button>
              )}
              {phase === "captured" && (
                <>
                  <Button variant="secondary" onClick={retake} icon={<RotateCcw className="h-4 w-4" />}>
                    Retake
                  </Button>
                  <Button onClick={confirm}>Continue</Button>
                </>
              )}
              {phase === "error" && (
                <>
                  <Button
                    variant="secondary"
                    onClick={() => {
                      close();
                      onFallback("upload");
                    }}
                    icon={<Upload className="h-4 w-4" />}
                  >
                    Upload a photo
                  </Button>
                  <Button
                    onClick={() => {
                      close();
                      onFallback("design");
                    }}
                  >
                    Create without a photo
                  </Button>
                </>
              )}
              {phase !== "captured" && (
                <Button variant="ghost" onClick={close}>
                  Cancel
                </Button>
              )}
            </div>

            <p className="mt-5 flex items-start gap-2 text-xs text-muted">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              Your photo stays on this device until you confirm it. It&apos;s only used to create your avatar, is never stored, and is never used for face recognition.
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
