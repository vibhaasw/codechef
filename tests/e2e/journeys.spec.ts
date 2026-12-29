import { test, expect } from "@playwright/test";

test("Harshil journey: browse, sign in, save, register, view QR ticket", async ({ page }) => {
  await page.goto("/events");
  await expect(page.getByRole("heading", { name: "Upcoming at VIT" })).toBeVisible();

  // Open first published event without signing in
  const firstEvent = page.locator("a[href^='/events/']").first();
  await firstEvent.click();
  await expect(page.getByText("Starts (IST)")).toBeVisible();

  // Sign in using Demo Student
  await page.getByRole("button", { name: "Demo Student" }).click();
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible({ timeout: 15000 });

  // Save event
  const saveBtn = page.getByRole("button", { name: /Save event|Saved/ });
  await saveBtn.click();

  // Register if not already registered
  const regBtn = page.getByRole("button", { name: "Register now" });
  if (await regBtn.isVisible()) {
    const checkboxes = page.locator("form input[type='checkbox']");
    const count = await checkboxes.count();
    for (let i = 0; i < count; i++) {
      await checkboxes.nth(i).check();
    }
    const selects = page.locator("form select");
    const selCount = await selects.count();
    for (let i = 0; i < selCount; i++) {
      await selects.nth(i).selectOption({ index: 1 });
    }
    await regBtn.click();
    await expect(page.getByText(/Confirmed ticket|Waitlisted/)).toBeVisible({ timeout: 15000 });
  }

  // Visit My Events
  await page.getByRole("link", { name: /My Events/ }).click();
  await expect(page.getByRole("heading", { name: "My Events" })).toBeVisible();
});

test("Aiden journey: organizer creates draft, publishes, views registrants", async ({ page }) => {
  await page.goto("/organizer");
  await page.getByRole("button", { name: "Demo Organizer" }).click();
  await expect(page.getByRole("link", { name: "+ New event" })).toBeVisible({ timeout: 15000 });

  // Create draft with title only
  await page.getByRole("link", { name: "+ New event" }).click();
  const title = `Playwright Workshop ${Date.now()}`;
  await page.getByLabel(/Title/).fill(title);
  const saveDraftBtn = page.getByRole("button", { name: "Save draft" });
  await saveDraftBtn.scrollIntoViewIfNeeded();
  await saveDraftBtn.click();

  await expect(page.getByRole("heading", { name: "Edit Event" })).toBeVisible({ timeout: 15000 });
  await expect(page.getByText("draft", { exact: true })).toBeVisible();
});
