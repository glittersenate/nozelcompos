/**
 * Metadata attached to every statutory data table.
 *
 * `asOf` is the date the value is known to be current. `citation` is the
 * governing law. `needsOwnerConfirmation` marks values that must be checked
 * against the official notification before production use — the engine still
 * uses them, but they are explicitly not presented as legal advice.
 */
export interface StatutoryMetadata {
  asOf: string;
  citation: string;
  needsOwnerConfirmation: boolean;
}

export const INDIA_AS_OF = "2026-12-01";

export function metadata(
  citation: string,
  needsOwnerConfirmation = false,
  asOf = INDIA_AS_OF,
): StatutoryMetadata {
  return { asOf, citation, needsOwnerConfirmation };
}
