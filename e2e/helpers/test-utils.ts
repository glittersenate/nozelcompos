import { Page, expect } from "@playwright/test";
import JSZip from "jszip";
import * as fs from "fs";
import * as path from "path";

// Test fixtures
const TEST_ANALYSIS_FIXTURES = {
  withViolations: {
    file_name: "test_payroll.csv",
    total_employees: 10,
    violations_found: 5,
    compliance_score: 65,
    risk_score: 8.5,
    processing_time_seconds: 2.5,
    raw_data: null,
    violations: [
      {
        employee_name: "John Doe",
        violation_type: "overtime",
        severity: "high",
        state: "Maharashtra",
        description: "PF shortfall in Maharashtra",
      },
      {
        employee_name: "Jane Smith",
        violation_type: "gratuity",
        severity: "medium",
        state: "Karnataka",
        description: "Gratuity shortfall in Karnataka",
      },
    ],
  },
  noViolations: {
    file_name: "test_clean_payroll.csv",
    total_employees: 10,
    violations_found: 0,
    compliance_score: 100,
    risk_score: 0,
    processing_time_seconds: 1.5,
    raw_data: null,
    violations: [],
  },
};

export async function loginAsTestUser(page: Page) {
  if (process.env.TEST_USER_EMAIL && process.env.TEST_USER_PASSWORD) {
    await page.goto("/sign-in");
    await page.getByLabel("Email address").fill(process.env.TEST_USER_EMAIL);
    await page.getByLabel("Password").fill(process.env.TEST_USER_PASSWORD);
    await page.getByRole("button", { name: /sign in/i }).click();
    await page.waitForURL("/dashboard");
  }
}

export async function createTestAnalysis(page: Page): Promise<string> {
  // Try environment variable first
  if (process.env.TEST_ANALYSIS_ID) {
    return process.env.TEST_ANALYSIS_ID;
  }

  // Fallback: Create analysis via API
  const fixture = TEST_ANALYSIS_FIXTURES.withViolations;
  const response = await page.request.post("/api/v1/analysis", {
    data: {
      file_name: fixture.file_name,
      total_employees: fixture.total_employees,
      violations_found: fixture.violations_found,
      compliance_score: fixture.compliance_score,
      risk_score: fixture.risk_score,
      processing_time_seconds: fixture.processing_time_seconds,
    },
  });

  if (!response.ok()) {
    throw new Error(`Failed to create test analysis: ${response.status()}`);
  }

  const result = await response.json();
  return result.id;
}

export async function navigateToResults(page: Page, analysisId: string) {
  await page.goto(`/dashboard/results/${analysisId}`);
  await page.waitForLoadState("networkidle");
}

export async function openChat(page: Page) {
  await page.getByRole("button", { name: /chat/i }).click();
}

export async function waitForCopilotPreview(page: Page) {
  await expect(page.getByText("Correction Preview")).toBeVisible();
}

export async function downloadFile(page: Page, buttonText: string) {
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: buttonText }).click(),
  ]);
  const filePath = await download.path();
  return filePath;
}

export function verifyCSVStructure(content: string) {
  // Check basic CSV structure
  expect(content).toContain(",");
  expect(content).toMatch(/\n/);

  // Check for header row
  const lines = content.split("\n");
  expect(lines.length).toBeGreaterThan(1);

  // Verify no empty file
  expect(content.length).toBeGreaterThan(10);
}

export async function verifyCSVContent(filePath: string): Promise<string> {
  const content = fs.readFileSync(filePath, "utf-8");
  verifyCSVStructure(content);
  return content;
}

export async function verifyZIPStructure(filePath: string): Promise<string[]> {
  const fileContent = fs.readFileSync(filePath);
  const zip = new JSZip();

  try {
    await zip.loadAsync(fileContent);
  } catch (error) {
    throw new Error(`Invalid ZIP file: ${error}`);
  }

  const fileList: string[] = [];
  zip.forEach((relativePath, file) => {
    fileList.push(relativePath);
  });

  // Verify ZIP contains email templates
  expect(fileList.length).toBeGreaterThan(0);

  return fileList;
}

export async function extractZIPAndVerifyEmails(
  filePath: string,
): Promise<Record<string, string>> {
  const fileContent = fs.readFileSync(filePath);
  const zip = new JSZip();
  await zip.loadAsync(fileContent);

  const emails: Record<string, string> = {};

  for (const [filename, file] of Object.entries(zip.files)) {
    if (filename.endsWith(".html") || filename.endsWith(".txt")) {
      const content = await file.async("string");
      emails[filename] = content;

      // Verify email content
      expect(content.length).toBeGreaterThan(0);
    }
  }

  expect(Object.keys(emails).length).toBeGreaterThan(0);
  return emails;
}
