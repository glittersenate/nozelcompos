import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Format seconds into a human-readable time remaining string.
 * Examples: "~2m 30s", "~45s", "~1h 5m"
 */
export function formatTimeRemaining(
  seconds: number | null | undefined,
): string {
  if (seconds === null || seconds === undefined || seconds <= 0) return "";
  const totalSeconds = Math.ceil(seconds);
  if (totalSeconds < 60) return `~${totalSeconds}s`;
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  if (hours > 0) {
    return minutes > 0 ? `~${hours}h ${minutes}m` : `~${hours}h`;
  }
  return secs > 0 ? `~${minutes}m ${secs}s` : `~${minutes}m`;
}
