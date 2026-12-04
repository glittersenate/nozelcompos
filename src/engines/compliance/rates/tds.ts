/** TDS rules — canonical data lives in engines/shared/statutory. */
import { TAX_REGIMES } from "../../shared/statutory/income-tax";

export {
  TAX_REGIMES,
  SURCHARGE_BRACKETS,
  CESS_RATE,
  calculateTds,
  type TaxRegime,
  type TdsResult,
} from "../../shared/statutory/income-tax";

/** Backwards-compatible alias for older callers. */
export const TDS_CONFIG = {
  get standardDeduction() {
    return TAX_REGIMES.new.standardDeduction;
  },
  get slabs() {
    return TAX_REGIMES.new.slabs;
  },
  citation: TAX_REGIMES.new.meta.citation,
};
