/**
 * Unit Tests for Violation Query Engine
 * Tests the violation filtering, aggregation, and preview logic
 *
 * Run with: npm test -- violation-query.test.ts
 * Or with: node --test violation-query.test.ts
 */

import {
  queryViolations,
  getViolationPreview,
  hasViolations,
  type ViolationQuery,
  type ViolationQueryResult,
} from "../violation-query";

// Mock the database module
jest.mock("@/lib/db/queries", () => ({
  getViolationsByCheck: jest.fn(),
}));

import { getViolationsByCheck } from "@/lib/db/queries";

// Mock data for testing
const mockViolations = [
  {
    id: "v1",
    check_id: "check1",
    employee_name: "John Doe",
    violation_type: "Overtime - California",
    severity: "high" as const,
    description: "Worked over 8 hours in California without overtime pay",
    law_citation: "CA Labor Code § 510",
    penalty_estimate: "$450",
    current_value: "8 hours",
    required_value: "8 hours + 2 hours OT at 1.5x",
    suggested_fix: "Add 2 hours of overtime pay at 1.5x rate",
    combo_violations: null,
    industry_context: null,
    resolved: false,
    created_at: "2026-02-17T10:00:00Z",
  },
  {
    id: "v2",
    check_id: "check1",
    employee_name: "Jane Smith",
    violation_type: "Overtime - California",
    severity: "critical" as const,
    description: "Worked over 12 hours in California without 2x overtime",
    law_citation: "CA Labor Code § 510",
    penalty_estimate: "$600",
    current_value: "12 hours",
    required_value:
      "8 hours regular + 4 hours OT at 1.5x + hours over 12 at 2x",
    suggested_fix: "Add overtime pay for hours over 8",
    combo_violations: null,
    industry_context: null,
    resolved: false,
    created_at: "2026-02-17T10:05:00Z",
  },
  {
    id: "v3",
    check_id: "check1",
    employee_name: "John Doe",
    violation_type: "Minimum Wage - New York",
    severity: "high" as const,
    description: "Paid below minimum wage in New York",
    law_citation: "NY Labor Law § 652",
    penalty_estimate: "$300",
    current_value: "$12.00/hr",
    required_value: "$15.00/hr",
    suggested_fix: "Increase hourly rate to $15.00",
    combo_violations: null,
    industry_context: null,
    resolved: false,
    created_at: "2026-02-17T10:10:00Z",
  },
  {
    id: "v4",
    check_id: "check1",
    employee_name: "Bob Johnson",
    violation_type: "Meal Break - Texas",
    severity: "medium" as const,
    description: "Did not provide required meal breaks in Texas",
    law_citation: "TX Labor Code § 162.001",
    penalty_estimate: "$150",
    current_value: "No breaks provided",
    required_value: "Meal break required",
    suggested_fix: "Provide meal break",
    combo_violations: null,
    industry_context: null,
    resolved: false,
    created_at: "2026-02-17T10:15:00Z",
  },
  {
    id: "v5",
    check_id: "check1",
    employee_name: "Alice Williams",
    violation_type: "Overtime - California",
    severity: "medium" as const,
    description: "Overtime violation in California",
    law_citation: "CA Labor Code § 510",
    penalty_estimate: "$250",
    current_value: "10 hours",
    required_value: "8 hours + OT",
    suggested_fix: "Add overtime pay",
    combo_violations: null,
    industry_context: null,
    resolved: false,
    created_at: "2026-02-17T10:20:00Z",
  },
];

describe("Violation Query Engine", () => {
  // Setup mock before each test
  beforeEach(() => {
    jest.clearAllMocks();
    // Mock getViolationsByCheck to return our test data
    (getViolationsByCheck as jest.Mock).mockResolvedValue(mockViolations);
  });

  describe("queryViolations - State Filtering", () => {
    test("should filter violations by CA state", async () => {
      const result = await queryViolations({
        analysisId: "check1",
        state: "CA",
      });

      expect(result.totalCount).toBeGreaterThan(0);
      // All violations should be California violations
      result.violations.every((v) => {
        const hasCA =
          v.violation_type.includes("California") ||
          v.description.includes("California");
        expect(hasCA).toBe(true);
      });
    });

    test("should filter violations by CA state (case-insensitive)", async () => {
      const resultUpper = await queryViolations({
        analysisId: "check1",
        state: "CA",
      });

      const resultLower = await queryViolations({
        analysisId: "check1",
        state: "ca",
      });

      expect(resultUpper.totalCount).toEqual(resultLower.totalCount);
    });

    test("should filter violations by NY state", async () => {
      const result = await queryViolations({
        analysisId: "check1",
        state: "NY",
      });

      expect(result.totalCount).toBeGreaterThanOrEqual(1);
      result.violations.forEach((v) => {
        expect(
          v.violation_type.includes("New York") ||
            v.description.includes("New York"),
        ).toBe(true);
      });
    });

    test("should filter violations by TX state", async () => {
      const result = await queryViolations({
        analysisId: "check1",
        state: "TX",
      });

      expect(result.totalCount).toBeGreaterThanOrEqual(1);
      result.violations.forEach((v) => {
        expect(
          v.violation_type.includes("Texas") || v.description.includes("Texas"),
        ).toBe(true);
      });
    });
  });

  describe("queryViolations - Violation Type Filtering", () => {
    test("should filter violations by overtime type", async () => {
      const result = await queryViolations({
        analysisId: "check1",
        violationType: "overtime",
      });

      expect(result.totalCount).toBeGreaterThan(0);
      result.violations.forEach((v) => {
        expect(v.violation_type.toLowerCase()).toContain("overtime");
      });
    });

    test("should filter violations by minimum wage type", async () => {
      const result = await queryViolations({
        analysisId: "check1",
        violationType: "minimum_wage",
      });

      expect(result.totalCount).toBeGreaterThanOrEqual(1);
      result.violations.forEach((v) => {
        expect(v.violation_type.toLowerCase()).toContain("wage");
      });
    });

    test("should filter violations by meal_rest_break type", async () => {
      const result = await queryViolations({
        analysisId: "check1",
        violationType: "meal_rest_break",
      });

      expect(result.totalCount).toBeGreaterThanOrEqual(1);
      result.violations.forEach((v) => {
        expect(v.violation_type.toLowerCase()).toContain("break");
      });
    });
  });

  describe("queryViolations - Combined Filtering", () => {
    test("should filter by state AND violation type", async () => {
      const result = await queryViolations({
        analysisId: "check1",
        state: "CA",
        violationType: "overtime",
      });

      expect(result.totalCount).toBeGreaterThan(0);
      result.violations.forEach((v) => {
        expect(v.violation_type.toLowerCase()).toContain("overtime");
        expect(v.violation_type.toLowerCase()).toContain("california");
      });
    });

    test("should return empty for non-existent state+type combo", async () => {
      const result = await queryViolations({
        analysisId: "check1",
        state: "TX",
        violationType: "overtime",
      });

      expect(result.totalCount).toBe(0);
      expect(result.violations).toEqual([]);
    });
  });

  describe("queryViolations - Severity Filtering", () => {
    test("should filter by critical severity", async () => {
      const result = await queryViolations({
        analysisId: "check1",
        severity: "critical",
      });

      expect(result.totalCount).toBeGreaterThanOrEqual(1);
      result.violations.forEach((v) => {
        expect(v.severity).toBe("critical");
      });
    });

    test("should filter by high severity", async () => {
      const result = await queryViolations({
        analysisId: "check1",
        severity: "high",
      });

      expect(result.totalCount).toBeGreaterThanOrEqual(1);
      result.violations.forEach((v) => {
        expect(v.severity).toBe("high");
      });
    });
  });

  describe("queryViolations - Aggregation", () => {
    test("should calculate total count correctly", async () => {
      const result = await queryViolations({
        analysisId: "check1",
      });

      expect(result.totalCount).toEqual(result.violations.length);
      expect(result.totalCount).toBeGreaterThan(0);
    });

    test("should calculate total adjustment amount", async () => {
      const result = await queryViolations({
        analysisId: "check1",
      });

      expect(result.totalAdjustment).toBeGreaterThan(0);
      // Should sum up penalty estimates
      expect(result.totalAdjustment).toBeGreaterThanOrEqual(100);
    });

    test("should build correct breakdown by type", async () => {
      const result = await queryViolations({
        analysisId: "check1",
      });

      expect(result.breakdown).toHaveProperty("overtime");
      expect(result.breakdown.overtime).toBeGreaterThan(0);
    });

    test("should count unique employees", async () => {
      const result = await queryViolations({
        analysisId: "check1",
      });

      expect(result.employeeCount).toBeGreaterThan(0);
      expect(result.employeeCount).toBeLessThanOrEqual(result.totalCount);
    });

    test("should extract all unique states", async () => {
      const result = await queryViolations({
        analysisId: "check1",
      });

      expect(result.states).toBeInstanceOf(Array);
      expect(result.states.length).toBeGreaterThan(0);
      expect(["CA", "NY", "TX"]).toContainAll(...result.states);
    });
  });

  describe("getViolationPreview", () => {
    test("should return preview summary without full violations", async () => {
      const preview = await getViolationPreview({
        analysisId: "check1",
        state: "CA",
        violationType: "overtime",
      });

      expect(preview.state).toBe("CA");
      expect(preview.violationType).toBe("overtime");
      expect(preview.employeeCount).toBeGreaterThan(0);
      expect(preview.violationCount).toBeGreaterThan(0);
      expect(preview.totalAdjustment).toBeGreaterThan(0);
      expect(preview.breakdown).toBeTruthy();
    });

    test("should handle preview with just state", async () => {
      const preview = await getViolationPreview({
        analysisId: "check1",
        state: "NY",
      });

      expect(preview.state).toBe("NY");
      expect(preview.violationType).toBeNull();
      expect(preview.employeeCount).toBeGreaterThan(0);
    });

    test("should return zero counts for non-existent queries", async () => {
      const preview = await getViolationPreview({
        analysisId: "check1",
        state: "CA",
        violationType: "minimum_wage",
      });

      expect(preview.violationCount).toBe(0);
      expect(preview.employeeCount).toBe(0);
      expect(preview.totalAdjustment).toBe(0);
    });
  });

  describe("hasViolations", () => {
    test("should return true when violations exist", async () => {
      const has = await hasViolations({
        analysisId: "check1",
        state: "CA",
      });

      expect(has).toBe(true);
    });

    test("should return false when no violations exist", async () => {
      const has = await hasViolations({
        analysisId: "nonexistent",
        state: "CA",
      });

      expect(has).toBe(false);
    });

    test("should return false for non-existent state+type combo", async () => {
      const has = await hasViolations({
        analysisId: "check1",
        state: "TX",
        violationType: "overtime",
      });

      expect(has).toBe(false);
    });
  });

  describe("Real-world Scenarios", () => {
    test("should handle CA overtime remediation scenario", async () => {
      const result = await queryViolations({
        analysisId: "check1",
        state: "CA",
        violationType: "overtime",
      });

      expect(result.violations.length).toBe(3); // 3 CA overtime violations
      expect(result.employeeCount).toBe(3); // John, Jane, Alice
      expect(result.totalAdjustment).toBeGreaterThan(0);
    });

    test("should handle multi-state overview", async () => {
      const result = await queryViolations({
        analysisId: "check1",
      });

      // All violations across all states
      expect(result.violations.length).toBe(5);
      expect(result.states.length).toBe(3); // CA, NY, TX
      expect(result.breakdown.overtime).toBeGreaterThan(0);
    });

    test("should calculate adjustments for preview generation", async () => {
      const preview = await getViolationPreview({
        analysisId: "check1",
        state: "CA",
        violationType: "overtime",
      });

      // Preview should show:
      // - Number of employees affected (3)
      // - Total adjustment needed (~$1,300)
      // - Breakdown by violation type
      expect(preview.employeeCount).toBeGreaterThan(0);
      expect(preview.totalAdjustment).toBeGreaterThan(0);
      expect(preview.breakdown).toHaveProperty("overtime");
    });
  });

  describe("Edge Cases", () => {
    test("should handle empty analysis gracefully", async () => {
      const result = await queryViolations({
        analysisId: "empty_analysis",
      });

      expect(result.violations).toEqual([]);
      expect(result.totalCount).toBe(0);
      expect(result.totalAdjustment).toBe(0);
    });

    test("should handle undefined filters", async () => {
      const result = await queryViolations({
        analysisId: "check1",
        state: undefined,
        violationType: undefined,
      });

      expect(result.totalCount).toBeGreaterThan(0);
    });

    test("should handle case-insensitive state matching", async () => {
      const result1 = await queryViolations({
        analysisId: "check1",
        state: "CA",
      });

      const result2 = await queryViolations({
        analysisId: "check1",
        state: "ca",
      });

      expect(result1.totalCount).toEqual(result2.totalCount);
    });
  });
});

// Jest is the expected test runner for this file
// If running without Jest, ensure jest.mock and jest.clearAllMocks are polyfilled
