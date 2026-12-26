import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test("admin can open the migrated inbox without connecting Gmail", async ({ page }) => {
  await login(page);
  await page.goto("/admin/inbox");
  await expect(page.getByRole("main").getByRole("heading", { name: "Email inbox" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^(Connect|New script)$/ })).toBeVisible();
});
