/** ESI rules — canonical data lives in engines/shared/statutory. */
import { calculateEsi } from "../../shared/statutory/esi";

export { ESI_RULES, calculateEsi } from "../../shared/statutory/esi";

export function calculateEsiContribution(grossPay: number) {
  const result = calculateEsi(grossPay);
  return {
    employee: result.employee,
    employer: result.employer,
    covered: result.covered,
    citation: result.citation,
  };
}
