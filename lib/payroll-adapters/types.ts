/**
 * Payroll Adapter Types
 *
 * Core contracts for the adapter pattern. Each payroll system implements
 * PayrollAdapter to transform canonical PayrollCorrection[] into
 * system-specific CSV formats.
 */

import type { PayrollCorrection, EarningType } from "../correction-model";

// ─── Supported Payroll Systems ────────────────────────────────────────────────

export type PayrollSystem =
  | "gusto"
  | "rippling"
  | "adp"
  | "quickbooks"
  | "workday"
  | "paychex"
  | "generic";

// ─── Adapter Contract ─────────────────────────────────────────────────────────

export interface PayrollAdapter {
  /** Human-readable adapter name */
  name: string;

  /** Machine identifier matching PayrollSystem union */
  systemId: PayrollSystem;

  /** Transform canonical corrections into a payroll-system-specific CSV string */
  transformCorrections(corrections: PayrollCorrection[]): string;

  /** Map canonical EarningType enum values to system-specific earning codes */
  getEarningCodeMap(): Record<EarningType, string>;

  /** Return ordered list of column names produced by this adapter */
  getRequiredColumns(): string[];

  /** Return adapter metadata for UI display and documentation */
  getMetadata(): AdapterMetadata;
}

// ─── Adapter Metadata ─────────────────────────────────────────────────────────

export interface AdapterMetadata {
  /** Display name shown in the UI */
  displayName: string;

  /** Short description of the adapter and its target system */
  description: string;

  /** Optional link to payroll system import documentation */
  documentationUrl?: string;

  /** Which earning types this adapter can represent */
  supportedEarningTypes: EarningType[];
}
