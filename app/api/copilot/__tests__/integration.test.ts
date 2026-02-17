/**
 * Integration Tests for Copilot API Endpoints
 *
 * Tests the preview and generate endpoints with mocked dependencies:
 * - Clerk authentication
 * - Database queries
 * - Violation querying and workflow creation
 * - CSV and email generation
 */

import { POST as previewHandler } from "../preview/route";
import { POST as generateHandler } from "../generate/route";
import { NextRequest } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { queryViolations } from "@/lib/copilot/violation-query";
import { createCorrectionWorkflow } from "@/lib/copilot/correction-workflow";
import {
  getUser,
  getCopilotAction,
  updateCopilotAction,
  getComplianceCheck,
  createCopilotAction,
} from "@/lib/db/queries";
import { rateLimiter, getRateLimitHeaders } from "@/lib/rate-limiter";

jest.mock("@clerk/nextjs/server");
jest.mock("@/lib/copilot/violation-query");
jest.mock("@/lib/copilot/correction-workflow");
jest.mock("@/lib/db/queries");
jest.mock("@/lib/rate-limiter");

describe("Copilot API Integration Tests", () => {
  const mockUserId = "user_test_123";
  const mockAnalysisId = "analysis_456";
  const mockActionId = "action_789";

  beforeEach(() => {
    jest.clearAllMocks();

    // Default mock for auth
    (auth as jest.Mock).mockResolvedValue({
      userId: mockUserId,
    });

    // Default mock for getUser
    (getUser as jest.Mock).mockResolvedValue({
      id: mockUserId,
      subscription_tier: "pro",
      email: "test@example.com",
    });

    // Default mock for getComplianceCheck
    (getComplianceCheck as jest.Mock).mockResolvedValue({
      id: mockAnalysisId,
      user_id: mockUserId,
      state: "CA",
      violations_count: 5,
    });

    // Default mock for rate limiter
    (rateLimiter.checkRateLimit as jest.Mock).mockReturnValue({
      allowed: true,
      remaining: 10,
      resetAt: 1234567890000,
      limit: 10,
    });

    (getRateLimitHeaders as jest.Mock).mockReturnValue({
      "x-ratelimit-limit": "10",
      "x-ratelimit-remaining": "10",
      "x-ratelimit-reset": "1234567890",
    });
  });

  describe("Preview Endpoint", () => {
    test("should return preview with violations found", async () => {
      // Mock queryViolations to return valid violations
      const mockViolations = [
        {
          id: "v1",
          type: "overtime",
          state: "CA",
          description: "Overtime violation",
          severity: "high",
          employee_count: 3,
          total_amount: 5000,
        },
        {
          id: "v2",
          type: "minimum_wage",
          state: "CA",
          description: "Minimum wage violation",
          severity: "high",
          employee_count: 2,
          total_amount: 3000,
        },
      ];

      (queryViolations as jest.Mock).mockResolvedValue({
        violations: mockViolations,
        count: 2,
      });

      // Mock createCorrectionWorkflow
      (createCorrectionWorkflow as jest.Mock).mockResolvedValue({
        preview: {
          employeeCount: 5,
          totalAdjustment: 8000,
          breakdown: {
            overtime: { count: 1, amount: 5000 },
            minimum_wage: { count: 1, amount: 3000 },
          },
          violationCount: 2,
          state: "CA",
          violationType: undefined,
        },
        actionId: mockActionId,
      });

      const request = new NextRequest(
        "http://localhost:3000/api/copilot/preview",
        {
          method: "POST",
          body: JSON.stringify({
            analysisId: mockAnalysisId,
            command: "Show CA violations",
          }),
        },
      );

      const response = await previewHandler(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.preview).toBeDefined();
      expect(data.preview.employeeCount).toBe(5);
      expect(data.preview.totalAdjustment).toBe(8000);
      expect(data.actionId).toBe(mockActionId);
    });

    test("should return 400 when no violations found", async () => {
      // Mock queryViolations to return empty
      (queryViolations as jest.Mock).mockResolvedValue({
        violations: [
          {
            id: "v1",
            type: "overtime",
            state: "CA",
            description: "Overtime violation",
            severity: "high",
            employee_count: 1,
            total_amount: 1000,
          },
        ],
        count: 1,
      });

      const request = new NextRequest(
        "http://localhost:3000/api/copilot/preview",
        {
          method: "POST",
          body: JSON.stringify({
            analysisId: mockAnalysisId,
            command: "Show NY violations",
          }),
        },
      );

      const response = await previewHandler(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.success).toBe(false);
      expect(data.error).toContain("violations");
    });

    test("should return 401 when not authenticated", async () => {
      (auth as jest.Mock).mockResolvedValue({ userId: null });

      const request = new NextRequest(
        "http://localhost:3000/api/copilot/preview",
        {
          method: "POST",
          body: JSON.stringify({
            analysisId: mockAnalysisId,
            command: "Show CA violations",
          }),
        },
      );

      const response = await previewHandler(request);
      const data = await response.json();

      expect(response.status).toBe(401);
      expect(data.success).toBe(false);
    });

    test("should return 404 when compliance check not found", async () => {
      (getComplianceCheck as jest.Mock).mockResolvedValue(null);

      const request = new NextRequest(
        "http://localhost:3000/api/copilot/preview",
        {
          method: "POST",
          body: JSON.stringify({
            analysisId: mockAnalysisId,
            command: "Show CA violations",
          }),
        },
      );

      const response = await previewHandler(request);
      const data = await response.json();

      expect(response.status).toBe(404);
      expect(data.success).toBe(false);
      expect(data.error).toContain("not found");
    });

    test("should enforce rate limiting for free tier", async () => {
      (getUser as jest.Mock).mockResolvedValue({
        id: mockUserId,
        subscription_tier: "free",
        email: "test@example.com",
      });

      (rateLimiter.checkRateLimit as jest.Mock).mockReturnValue({
        allowed: false,
        remaining: 0,
        resetAt: 1234567890000,
        limit: 10,
      });

      const request = new NextRequest(
        "http://localhost:3000/api/copilot/preview",
        {
          method: "POST",
          body: JSON.stringify({
            analysisId: mockAnalysisId,
            command: "Show CA violations",
          }),
        },
      );

      const response = await previewHandler(request);
      const data = await response.json();

      expect(response.status).toBe(429);
      expect(data.success).toBe(false);
    });
  });

  describe("Generate Endpoint", () => {
    test("should generate CSV file successfully", async () => {
      (getCopilotAction as jest.Mock).mockResolvedValue({
        id: mockActionId,
        user_id: mockUserId,
        analysis_id: mockAnalysisId,
        parsed_intent: {
          state: "CA",
          violationType: "overtime",
          action: "generate_csv",
          type: "generate",
        },
        action_taken: null,
      });

      const mockViolations = [
        {
          id: "v1",
          type: "overtime",
          state: "CA",
          description: "Overtime violation",
          severity: "high",
          employee_count: 3,
          total_amount: 5000,
        },
      ];

      (queryViolations as jest.Mock).mockResolvedValue({
        violations: mockViolations,
        count: 1,
      });

      const mockWorkflow = {
        preview: {
          employeeCount: 3,
          totalAdjustment: 5000,
          breakdown: { overtime: { count: 1, amount: 5000 } },
          violationCount: 1,
          state: "CA",
          violationType: "overtime",
        },
        actionId: mockActionId,
        generateCSV: jest.fn().mockResolvedValue(Buffer.from("csv data")),
        generateEmails: jest.fn(),
      };

      (createCorrectionWorkflow as jest.Mock).mockResolvedValue(mockWorkflow);
      (updateCopilotAction as jest.Mock).mockResolvedValue({ success: true });

      const request = new NextRequest(
        "http://localhost:3000/api/copilot/generate",
        {
          method: "POST",
          body: JSON.stringify({
            actionId: mockActionId,
            outputType: "csv_only",
            payrollSystem: "gusto",
          }),
        },
      );

      const response = await generateHandler(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.downloads).toBeDefined();
      expect(data.downloads.csv).toBeDefined();
      expect(data.downloads.csv.content).toBeDefined(); // base64 encoded
      expect(updateCopilotAction).toHaveBeenCalled();
    });

    test("should generate emails and CSV together", async () => {
      (getCopilotAction as jest.Mock).mockResolvedValue({
        id: mockActionId,
        user_id: mockUserId,
        analysis_id: mockAnalysisId,
        parsed_intent: {
          state: "CA",
          violationType: "overtime",
          action: "generate_csv_emails",
          type: "generate",
        },
        action_taken: null,
      });

      const mockViolations = [
        {
          id: "v1",
          type: "overtime",
          state: "CA",
          description: "Overtime violation",
          severity: "high",
          employee_count: 2,
          total_amount: 4000,
        },
      ];

      (queryViolations as jest.Mock).mockResolvedValue({
        violations: mockViolations,
        count: 1,
      });

      const mockWorkflow = {
        preview: {
          employeeCount: 2,
          totalAdjustment: 4000,
          breakdown: { overtime: { count: 1, amount: 4000 } },
          violationCount: 1,
          state: "CA",
          violationType: "overtime",
        },
        actionId: mockActionId,
        generateCSV: jest.fn().mockResolvedValue(Buffer.from("csv data")),
        generateEmails: jest
          .fn()
          .mockResolvedValue(Buffer.from("email zip data")),
      };

      (createCorrectionWorkflow as jest.Mock).mockResolvedValue(mockWorkflow);
      (updateCopilotAction as jest.Mock).mockResolvedValue({ success: true });

      const request = new NextRequest(
        "http://localhost:3000/api/copilot/generate",
        {
          method: "POST",
          body: JSON.stringify({
            actionId: mockActionId,
            outputType: "both",
            payrollSystem: "gusto",
          }),
        },
      );

      const response = await generateHandler(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.downloads.csv).toBeDefined();
      expect(data.downloads.emails).toBeDefined();
      expect(data.downloads.csv.content).toBeDefined();
      expect(data.downloads.emails.content).toBeDefined();
    });

    test("should return 404 when action not found", async () => {
      (getCopilotAction as jest.Mock).mockResolvedValue(null);

      const request = new NextRequest(
        "http://localhost:3000/api/copilot/generate",
        {
          method: "POST",
          body: JSON.stringify({
            actionId: "invalid_action_id",
            outputType: "csv_only",
            payrollSystem: "gusto",
          }),
        },
      );

      const response = await generateHandler(request);
      const data = await response.json();

      expect(response.status).toBe(404);
      expect(data.success).toBe(false);
      expect(data.error).toContain("not found");
    });

    test("should return 403 when user does not own action", async () => {
      (getCopilotAction as jest.Mock).mockResolvedValue({
        id: mockActionId,
        user_id: "different_user",
        analysis_id: mockAnalysisId,
        parsed_intent: {
          state: "CA",
          violationType: "overtime",
        },
        action_taken: null,
      });

      const request = new NextRequest(
        "http://localhost:3000/api/copilot/generate",
        {
          method: "POST",
          body: JSON.stringify({
            actionId: mockActionId,
            outputType: "csv_only",
            payrollSystem: "gusto",
          }),
        },
      );

      const response = await generateHandler(request);
      const data = await response.json();

      expect(response.status).toBe(403);
      expect(data.success).toBe(false);
    });

    test("should return 404 when compliance check not found during generate", async () => {
      (getCopilotAction as jest.Mock).mockResolvedValue({
        id: mockActionId,
        user_id: mockUserId,
        analysis_id: mockAnalysisId,
        parsed_intent: {
          state: "CA",
          violationType: "overtime",
        },
        action_taken: null,
      });

      (getComplianceCheck as jest.Mock).mockResolvedValue(null);

      const request = new NextRequest(
        "http://localhost:3000/api/copilot/generate",
        {
          method: "POST",
          body: JSON.stringify({
            actionId: mockActionId,
            outputType: "csv_only",
            payrollSystem: "gusto",
          }),
        },
      );

      const response = await generateHandler(request);
      const data = await response.json();

      expect(response.status).toBe(404);
      expect(data.success).toBe(false);
      expect(data.error).toContain("Analysis not found");
    });

    test("should update action_taken status on successful generation", async () => {
      (getCopilotAction as jest.Mock).mockResolvedValue({
        id: mockActionId,
        user_id: mockUserId,
        analysis_id: mockAnalysisId,
        parsed_intent: {
          state: "CA",
          violationType: "overtime",
        },
        action_taken: null,
      });

      const mockViolations = [
        {
          id: "v1",
          type: "overtime",
          state: "CA",
          description: "Overtime violation",
          severity: "high",
          employee_count: 1,
          total_amount: 2000,
        },
      ];

      (queryViolations as jest.Mock).mockResolvedValue({
        violations: mockViolations,
        count: 1,
      });

      const mockWorkflow = {
        preview: {
          employeeCount: 1,
          totalAdjustment: 2000,
          breakdown: { overtime: { count: 1, amount: 2000 } },
          violationCount: 1,
          state: "CA",
          violationType: "overtime",
        },
        actionId: mockActionId,
        generateCSV: jest.fn().mockResolvedValue(Buffer.from("csv data")),
        generateEmails: jest.fn(),
      };

      (createCorrectionWorkflow as jest.Mock).mockResolvedValue(mockWorkflow);
      (updateCopilotAction as jest.Mock).mockResolvedValue({ success: true });

      const request = new NextRequest(
        "http://localhost:3000/api/copilot/generate",
        {
          method: "POST",
          body: JSON.stringify({
            actionId: mockActionId,
            outputType: "csv_only",
            payrollSystem: "gusto",
          }),
        },
      );

      const response = await generateHandler(request);

      expect(response.status).toBe(200);
      expect(updateCopilotAction).toHaveBeenCalledWith(mockActionId, {
        action_taken: "csv_only",
      });
    });

    test("should handle generate errors gracefully", async () => {
      (getCopilotAction as jest.Mock).mockRejectedValue(
        new Error("Database error"),
      );

      const request = new NextRequest(
        "http://localhost:3000/api/copilot/generate",
        {
          method: "POST",
          body: JSON.stringify({
            actionId: mockActionId,
            outputType: "csv_only",
            payrollSystem: "gusto",
          }),
        },
      );

      const response = await generateHandler(request);
      const data = await response.json();

      expect(response.status).toBe(500);
      expect(data.success).toBe(false);
      expect(data.error).toContain("error");
    });
  });

  describe("Request Validation", () => {
    test("should validate analysisId in preview request", async () => {
      const request = new NextRequest(
        "http://localhost:3000/api/copilot/preview",
        {
          method: "POST",
          body: JSON.stringify({
            command: "Show CA violations",
            // missing analysisId
          }),
        },
      );

      const response = await previewHandler(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.success).toBe(false);
    });

    test("should validate actionId in generate request", async () => {
      const request = new NextRequest(
        "http://localhost:3000/api/copilot/generate",
        {
          method: "POST",
          body: JSON.stringify({
            outputType: "csv_only",
            payrollSystem: "gusto",
            // missing actionId
          }),
        },
      );

      const response = await generateHandler(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.success).toBe(false);
    });
  });

  describe("CSV Data Format", () => {
    test("generated CSV should be properly base64 encoded", async () => {
      (getCopilotAction as jest.Mock).mockResolvedValue({
        id: mockActionId,
        user_id: mockUserId,
        analysis_id: mockAnalysisId,
        parsed_intent: {
          state: "CA",
          violationType: "overtime",
        },
        action_taken: null,
      });

      const csvData = Buffer.from("name,amount\nJohn Doe,1000");

      const mockWorkflow = {
        preview: {
          employeeCount: 1,
          totalAdjustment: 1000,
          breakdown: { overtime: { count: 1, amount: 1000 } },
          violationCount: 1,
          state: "CA",
          violationType: "overtime",
        },
        actionId: mockActionId,
        generateCSV: jest.fn().mockResolvedValue(csvData),
        generateEmails: jest.fn(),
      };

      (queryViolations as jest.Mock).mockResolvedValue({
        violations: [],
        count: 0,
      });
      (createCorrectionWorkflow as jest.Mock).mockResolvedValue(mockWorkflow);
      (updateCopilotAction as jest.Mock).mockResolvedValue({ success: true });

      const request = new NextRequest(
        "http://localhost:3000/api/copilot/generate",
        {
          method: "POST",
          body: JSON.stringify({
            actionId: mockActionId,
            outputType: "csv_only",
            payrollSystem: "gusto",
          }),
        },
      );

      const response = await generateHandler(request);
      const data = await response.json();

      expect(data.downloads.csv.content).toBeDefined();
      // Verify base64 encoding
      const decodedData = Buffer.from(data.downloads.csv.content, "base64");
      expect(decodedData.toString()).toBe("name,amount\nJohn Doe,1000");
    });
  });
});
