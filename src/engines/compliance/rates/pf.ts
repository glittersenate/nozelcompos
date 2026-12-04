/** PF rules — canonical data lives in engines/shared/statutory. */
import { calculatePf } from "../../shared/statutory/provident-fund";

export { PF_RULES, calculatePf } from "../../shared/statutory/provident-fund";

export function calculatePfContribution(basicPlusDa: number) {
  const result = calculatePf(basicPlusDa);
  return {
    employee: result.employee,
    employer: result.employerTotal,
    citation: result.citation,
  };
}
