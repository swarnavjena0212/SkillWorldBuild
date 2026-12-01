"use client";

/** Uses the native share sheet where available, otherwise copies the link. */
export async function sharePortfolio(name: string): Promise<"shared" | "copied" | "failed"> {
  const url = `${window.location.origin}/portfolio`;
  const data = { title: `${name} · SkillProof`, text: `See what ${name} can do on SkillSprint`, url };
  try {
    if (navigator.share && (!navigator.canShare || navigator.canShare(data))) {
      await navigator.share(data);
      return "shared";
    }
    await navigator.clipboard.writeText(url);
    return "copied";
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") return "failed";
    try {
      await navigator.clipboard.writeText(url);
      return "copied";
    } catch {
      return "failed";
    }
  }
}
