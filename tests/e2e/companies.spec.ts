import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("companies", () => {
  test("admin can load /companies and see the table shell", async ({
    page,
  }) => {
    await login(page);
    await page.goto("/companies");
    await expect(
      page.getByRole("main").getByRole("heading", { name: /companies/i }),
    ).toBeVisible();
    await expect(page.locator("table").first()).toBeVisible();
  });

  test("command palette opens with ⌘K and closes with Escape", async ({
    page,
  }) => {
    await login(page);
    await page.goto("/companies");
    await page.getByRole("button", { name: "Open command palette" }).focus();
    await page.keyboard.press("ControlOrMeta+KeyK");
    const palette = page.getByRole("dialog", { name: "Command palette" });
    await expect(palette).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(palette).toBeHidden();
  });
});

test("selection tracks visible companies and can be cleared", async ({ page }) => {
  await login(page);
  await page.goto("/companies");
  const table = page.locator("table").first();
  const items = table.locator('tbody input[aria-label^="Select "]');
  await expect(items.first()).toBeVisible();
  const count = await items.count();
  const all = table.getByLabel("Select all", { exact: true });
  await items.first().check();
  await expect(page.getByText("1 selected", { exact: true })).toBeVisible();
  if (count > 1) {
    await expect(all).toHaveJSProperty("indeterminate", true);
    await all.check();
  }
  await expect(page.getByText(`${count} selected`, { exact: true })).toBeVisible();
  await all.uncheck();
  await expect(table.locator("tbody input:checked[aria-label^='Select ']")).toHaveCount(0);
});
