import { ButtonLink } from "@/components/shared/Button";
import { LogoMark } from "@/components/shared/Logo";

export default function NotFound() {
  return (
    <div className="grid min-h-screen place-items-center bg-night-900 p-6 text-center text-white">
      <div>
        <div className="mx-auto w-fit">
          <LogoMark size={64} />
        </div>
        <h1 className="mt-6 text-5xl font-bold">Lost in the wilderness</h1>
        <p className="mt-3 text-white/70">This part of the map hasn&apos;t been built yet.</p>
        <div className="mt-8 flex justify-center gap-3">
          <ButtonLink href="/dashboard" variant="gold">
            Back to my world
          </ButtonLink>
          <ButtonLink href="/" variant="dark">
            Home page
          </ButtonLink>
        </div>
      </div>
    </div>
  );
}
