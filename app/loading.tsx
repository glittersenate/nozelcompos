import Image from "next/image";

/**
 * Global loading state. Renders automatically by Next.js's App Router
 * for any route that doesn't define its own `loading.tsx` — covers the
 * landing, dashboard, settings, results, batch results, sign-in/up, and
 * any other surface during route transitions or data fetches.
 *
 * Centered Nozel mark on a true-black canvas, with a slow rotation to
 * signal "thinking, not stuck". No caption — the spin alone carries
 * the affordance. Color is neutralized via `saturate-0` so a colored
 * source PNG reads as graphite on the V2 canvas.
 *
 * The 6s spin keyframe is defined in `app/globals.css` and short-
 * circuits under `prefers-reduced-motion`.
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
          width={56}
          height={56}
          priority
          className="h-14 w-14 saturate-0 opacity-90"
        />
      </div>
    </div>
  );
}