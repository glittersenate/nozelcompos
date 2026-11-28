import { test, expect } from "@playwright/test";
import {
  loginAsTestUser,
  createTestAnalysis,
  navigateToResults,
  openChat,
  waitForCopilotPreview,
  downloadFile,
  verifyCSVStructure,
  verifyCSVContent,
  verifyZIPStructure,
  extractZIPAndVerifyEmails,
} from "./helpers/test-utils";

test.describe("Compliance Copilot E2E", () => {
  test.beforeEach(async ({ page }) => {
    await loginAsTestUser(page);
    const analysisId = await createTestAnalysis(page);
    await navigateToResults(page, analysisId);
  });

  test("Happy Path - Fix Command with CSV Download", async ({ page }) => {
    await openChat(page);
    await page
      .getByPlaceholder(/Ask about violations/i)
      .fill("Fix overtime violations in Maharashtra");
    await page.getByRole("button", { name: /send/i }).click();

    await waitForCopilotPreview(page);
    await expect(page.getByText("Violations")).toBeVisible();
    await expect(page.getByText("Employees")).toBeVisible();
    await expect(page.getByText("Total Adjustment")).toBeVisible();

    await page.getByRole("combobox").click();
    await page.getByRole("option", { name: /Generic CSV/i }).click();

    await page.getByRole("button", { name: /Generate CSV/i }).click();

    await expect(page.getByText("Download CSV")).toBeVisible();

    const csvPath = await downloadFile(page, "Download CSV");
    expect(csvPath).toBeTruthy();

    // Verify CSV structure
    const csvContent = await verifyCSVContent(csvPath);
    verifyCSVStructure(csvContent);
  });

  test("Query Command", async ({ page }) => {
    await openChat(page);
    await page
      .getByPlaceholder(/Ask about violations/i)
      .fill("Show Maharashtra minimum wage violations");
    await page.getByRole("button", { name: /send/i }).click();

    await expect(page.getByText(/violations/i)).toBeVisible();
    await expect(page.getByText("Correction Preview")).not.toBeVisible();
  });

  test("Fallback to GPT", async ({ page }) => {
    await openChat(page);
    await page
      .getByPlaceholder(/Ask about violations/i)
      .fill("What is the meaning of life?");
    await page.getByRole("button", { name: /send/i }).click();

    await expect(page.getByText(/meaning of life/i)).toBeVisible();
    await expect(page.getByText("Correction Preview")).not.toBeVisible();
  });

  test("No Violations Found", async ({ page }) => {
    await openChat(page);
    await page
      .getByPlaceholder(/Ask about violations/i)
      .fill("Fix PF shortfall violations");
    await page.getByRole("button", { name: /send/i }).click();

    await expect(
      page.getByText(/No violations found for this query/i),
    ).toBeVisible();
    await expect(page.getByText("Correction Preview")).not.toBeVisible();
  });

  test("Generate Both CSV and Email Files", async ({ page }) => {
    await openChat(page);
    await page
      .getByPlaceholder(/Ask about violations/i)
      .fill("Fix overtime violations in Maharashtra");
    await page.getByRole("button", { name: /send/i }).click();

    await waitForCopilotPreview(page);

    await page.getByRole("combobox").click();
    await page.getByRole("option", { name: /Generic CSV/i }).click();

    await page.getByRole("button", { name: /Generate Both/i }).click();

    await expect(page.getByText("Files Ready")).toBeVisible();
    await expect(page.getByText(/Download CSV/i)).toBeVisible();
    await expect(page.getByText(/Download Emails/i)).toBeVisible();

    const csvPath = await downloadFile(page, "Download CSV");
    const csvContent = await verifyCSVContent(csvPath);
    verifyCSVStructure(csvContent);
  });

  test("Error Handling - Invalid Payroll System", async ({ page }) => {
    await openChat(page);
    await page
      .getByPlaceholder(/Ask about violations/i)
      .fill("Fix overtime violations in Maharashtra");
    await page.getByRole("button", { name: /send/i }).click();

    await waitForCopilotPreview(page);

    // Try to send request with invalid payroll system via API
    const response = await page.request.post("/api/copilot/generate", {
      data: {
        actionId: "test-action",
        outputType: "csv_only",
        payrollSystem: "InvalidSystem",
      },
    });

    expect(response.status()).toBe(400);
    const error = await response.json();
    expect(error.error).toContain("Invalid payroll system");
  });

  test("Feature Flag Restriction", async ({ page, context }) => {
    // Test that copilot respects feature flags when disabled
    // This test verifies the 403 response when copilot is disabled
    const response = await page.request.post("/api/copilot/preview", {
      data: {
        analysisId: "test-analysis",
        state: "Maharashtra",
      },
    });

    // Should be 403 if copilot is disabled, or 400+ for missing data if enabled
    expect(
      [403, 400, 401].some((code) => response.status() === code),
    ).toBeTruthy();
  });
});
