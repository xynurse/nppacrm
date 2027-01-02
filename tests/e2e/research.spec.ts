import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test("admin can inspect a company scorecard without running AI", async ({
  page,
}) => {
  await login(page);
  await page.goto("/admin/research");
  await expect(
    page.getByRole("heading", { name: "Sponsor heat map" }),
  ).toBeVisible();
  await page.locator("tbody button").first().click();
  await expect(page.getByLabel("Audience fit", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Contact Finder" }),
  ).toBeVisible();
});

test("gallery cards open company details", async ({ page }) => {
  await login(page);
  await page.goto("/companies");
  // Wait for the toolbar to settle before clicking its right-aligned link.
  await page.evaluate(async () => { await document.fonts.ready; });
  await page.getByRole("link", { name: "Gallery view" }).click();
  await expect(page).toHaveURL(/layout=gallery/);
  await page.getByRole("link", { name: "Table view" }).click();
  await expect(page.locator("table").first()).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("link", { name: "Table view" })).toBeVisible();
  await page
    .getByRole("button", { name: /Next action / })
    .first()
    .click();
  await expect(page).toHaveURL(/record=/);
});

test("activity calendars retain the selected month when switching", async ({
  page,
}) => {
  await login(page);
  await page.goto("/calendar?show=actions&month=2026-12");
  await page.getByRole("link", { name: "Next →" }).click();
  await expect(page.getByText("January 2027")).toBeVisible();
  await page.getByRole("link", { name: "Interactions", exact: true }).click();
  await expect(page).toHaveURL(/show=interactions&month=2027-01/);
});
