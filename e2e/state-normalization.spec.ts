import { test, expect } from "@playwright/test";
import { normalizeState } from "../lib/ca-rules";
import { analyzePayrollCompliance } from "../lib/compliance-analyzer";
import * as dbQueries from "../lib/db/queries";

test.describe("normalizeState Regression Coverage", () => {
  test("should normalize various California location formats to CA", () => {
    expect(normalizeState("CA")).toBe("CA");
    expect(normalizeState("California")).toBe("CA");
    expect(normalizeState("california")).toBe("CA");
  });

  test("non-CA location (e.g. NY) -> employee is skipped, appears in skipped_employees count", async () => {
    // Stub the database queries to return mock data and not touch the database
    const mockCheck = {
      id: "test-check-123",
      user_id: "test-user-123",
      file_name: "test.csv",
      total_employees: 2,
      violations_found: 0,
      compliance_score: 100,
      raw_data: [
        { name: "John CA", location: "CA", gross_pay: 1000, hourly_rate: 25, hours_worked: 40 },
        { name: "Jane NY", location: "NY", gross_pay: 1000, hourly_rate: 25, hours_worked: 40 }
      ],
    };

    // Override the DB methods on the imported module object
    (dbQueries as any).getComplianceCheck = async (id: string, userId: string) => {
      return mockCheck;
    };
    (dbQueries as any).getHighConfidencePatterns = async (userId: string) => {
      return new Map();
    };
    (dbQueries as any).updateComplianceCheck = async (id: string, data: any) => {
      return mockCheck;
    };
    (dbQueries as any).createViolations = async (violations: any) => {
      return [];
    };
    (dbQueries as any).getCachedAnalysis = async (signature: string) => {
      return null;
    };
    (dbQueries as any).setCachedAnalysis = async (data: any) => {
      return {};
    };

    const result = await analyzePayrollCompliance("test-check-123", "test-user-123");
    
    // Total employees = 2 (John CA, Jane NY)
    // Jane NY should be skipped (non-CA location)
    // John CA is analyzed
    expect(result.totalEmployees).toBe(2);
    expect(result.analyzedEmployees).toBe(1);
    expect(result.skippedEmployees).toBe(1);
  });
});

