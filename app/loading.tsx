import Image from "next/image";

/**
 * Global loading state. Renders automatically by Next.js's App Router
 * for any route that doesn't define its own `loading.tsx` — covers the
 * landing, docs, contact, sign-in/up, and dashboard pre-render.
 *
 * Centered Nozel mark on a true-black canvas, with a slow rotation to
 * signal "thinking, not stuck". Color is neutralized via `saturate-0`
 * so a colored source PNG reads as graphite on the V2 canvas. The
 * 6s spin keyframe is defined in `app/globals.css` and short-circuits
 * under `prefers-reduced-motion`.
 */
export default function Loading() {
  return (
    <div
      role="status"
      aria-label="Loading"
      className="flex min-h-screen items-center justify-center bg-background"
    >
      <div className="animate-spin-slow">
        <Image
          src="/logo.png"
          alt=""
          width={48}
          height={48}
          priority
          className="h-12 w-12 saturate-0 opacity-90"
        />
      </div>
    </div>
  );
}