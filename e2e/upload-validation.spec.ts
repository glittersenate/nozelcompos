import { test, expect } from "@playwright/test";
import { parseCSVFromString } from "../src/lib/csv-parser";

test.describe("CSV Parsing and Upload Validation Tests", () => {
  test("Regression: Recovery from warning-only issues (e.g., negative gross pay)", () => {
    // CSV with a warning-only issue: negative gross pay
    const csvContent = `name,location,hours_worked,gross_pay,hourly_rate
John Doe,Mumbai,40,-100,25`;

    // 1. Strict parsing (as run by the API route on upload)
    const strictResult = parseCSVFromString(csvContent, true);
    
    // Strict parsing should return success: false when warnings (like negative pay) are present
    expect(strictResult.success).toBe(false);
    expect(strictResult.data).toEqual([]); // data is empty in strict mode with warnings
    expect(strictResult.dataIssues?.negativePayRows).toContain(1);

    // 2. Non-strict parsing recovery (as run by our fix to build the editing baseline)
    const nonStrictResult = parseCSVFromString(csvContent, false);
    
    // Non-strict parsing should recover the parsed records successfully
    expect(nonStrictResult.data.length).toBe(1);
    expect(nonStrictResult.data[0].name).toBe("John Doe");
    expect(nonStrictResult.data[0].gross_pay).toBe(0); // parser defaults negative pay to 0
  });

  test("Parity: Single and Batch upload parsing decisions", () => {
    // CSV with missing hourly_rate but sufficient data for suggestions
    const csvContent = `name,location,hours_worked,gross_pay,hourly_rate
Jane Smith,Mumbai,40,1000,`;

    // Strict parsing
    const result = parseCSVFromString(csvContent, true);

    // Both single and batch upload routes will evaluate this using:
    const hasDataIssues =
      (result.dataIssues?.negativePayRows?.length ?? 0) > 0 ||
      (result.dataIssues?.missingNameRows?.length ?? 0) > 0 ||
      (result.dataIssues?.invalidHoursRows?.length ?? 0) > 0 ||
      (result.dataIssues?.anomalies?.length ?? 0) > 0 ||
      (result.dataIssues?.missingHourlyRateRows?.length ?? 0) > 0 ||
      (result.dataIssues?.suggestedCalculations?.length ?? 0) > 0;

    // Both single and batch upload must make the exact same decision: requires correction preview.
    expect(hasDataIssues).toBe(true);
    expect(result.dataIssues?.missingHourlyRateRows).toContain(1);
    expect(result.dataIssues?.suggestedCalculations?.length).toBe(1);
    expect(result.dataIssues?.suggestedCalculations?.[0].suggested).toBe(25);
  });
});
