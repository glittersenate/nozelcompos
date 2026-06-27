/**
 * Payroll Adapter Registry
 *
 * Central registry for all payroll system adapters. Provides dynamic adapter
 * selection via getAdapter() and metadata listing via listAdapters().
 * Import this module in API routes to transform corrections into
 * system-specific CSV exports.
 */

import { GustoAdapter } from "./gusto-adapter";
import { RipplingAdapter } from "./rippling-adapter";
import { ADPAdapter } from "./adp-adapter";
import { QuickBooksAdapter } from "./quickbooks-adapter";
import { WorkdayAdapter } from "./workday-adapter";
import { PaychexAdapter } from "./paychex-adapter";
import { GenericAdapter } from "./generic-adapter";
import type { PayrollSystem, PayrollAdapter, AdapterMetadata } from "./types";

// ─── Adapter Instances ────────────────────────────────────────────────────────

const adapters: Record<PayrollSystem, PayrollAdapter> = {
  gusto: new GustoAdapter(),
  rippling: new RipplingAdapter(),
  adp: new ADPAdapter(),
  quickbooks: new QuickBooksAdapter(),
  workday: new WorkdayAdapter(),
  paychex: new PaychexAdapter(),
  generic: new GenericAdapter(),
};

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Retrieve the adapter for a given payroll system.
 * Throws if the system identifier is not recognized.
 */
export function getAdapter(system: PayrollSystem): PayrollAdapter {
  const adapter = adapters[system];
  if (!adapter) {
    throw new Error(
      `Unknown payroll system: "${system}". Supported systems: ${Object.keys(adapters).join(", ")}`,
    );
  }
  return adapter;
}

/**
 * List all registered adapters with their metadata, useful for building
 * UI selectors or documentation pages.
 */
export function listAdapters(): Array<{
  id: PayrollSystem;
  metadata: AdapterMetadata;
}> {
  return Object.entries(adapters).map(([id, adapter]) => ({
    id: id as PayrollSystem,
    metadata: adapter.getMetadata(),
  }));
}

/**
 * Check whether a string is a valid PayrollSystem identifier.
 */
export function isValidPayrollSystem(system: string): system is PayrollSystem {
  return Object.prototype.hasOwnProperty.call(adapters, system);
}

// ─── Re-exports ───────────────────────────────────────────────────────────────

export type { PayrollSystem, PayrollAdapter, AdapterMetadata } from "./types";
export { GustoAdapter } from "./gusto-adapter";
export { RipplingAdapter } from "./rippling-adapter";
export { ADPAdapter } from "./adp-adapter";
export { QuickBooksAdapter } from "./quickbooks-adapter";
export { WorkdayAdapter } from "./workday-adapter";
export { PaychexAdapter } from "./paychex-adapter";
export { GenericAdapter } from "./generic-adapter";
