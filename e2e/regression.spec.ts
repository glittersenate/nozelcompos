import { test, expect } from "@playwright/test";
import {
  loginAsTestUser,
  createTestAnalysis,
  navigateToResults,
  openChat,
} from "./helpers/test-utils";

test.describe("Regression Tests", () => {
  test.beforeEach(async ({ page }) => {
    await loginAsTestUser(page);
  });

  test("Existing Chat Q&A", async ({ page }) => {
    const analysisId = await createTestAnalysis(page);
    await navigateToResults(page, analysisId);
    await openChat(page);

    await page
      .getByPlaceholder(/Ask about violations/i)
      .fill("What are the violations in this report?");
    await page.getByRole("button", { name: /send/i }).click();

    await expect(page.getByText(/violations/i)).toBeVisible();
    await expect(page.getByText("Correction Preview")).not.toBeVisible();
  });

  test("Existing Violations Table", async ({ page }) => {
    const analysisId = await createTestAnalysis(page);
    await navigateToResults(page, analysisId);

    await expect(page.getByText(/Violations/i)).toBeVisible();
    await expect(page.getByRole("table")).toBeVisible();
  });

  test("Existing Download Buttons", async ({ page }) => {
    const analysisId = await createTestAnalysis(page);
    await navigateToResults(page, analysisId);

    await page.getByRole("button", { name: /Download/i }).click();
    await expect(page.getByText(/Payroll System/i)).toBeVisible();
  });

  test("Chat History", async ({ page }) => {
    const analysisId = await createTestAnalysis(page);
    await navigateToResults(page, analysisId);
    await openChat(page);

    await page.getByRole("button", { name: /Chat History/i }).click();
    await expect(page.getByText(/Chat History/i)).toBeVisible();
  });

  test("File Uploads", async ({ page }) => {
    const analysisId = await createTestAnalysis(page);
    await navigateToResults(page, analysisId);
    await openChat(page);

    await page.getByTitle(/Upload file/i).click();
    await expect(page.getByText(/Upload/i)).toBeVisible();
  });
});
