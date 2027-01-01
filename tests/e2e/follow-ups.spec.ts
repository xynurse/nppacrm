import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test("daily follow-ups reject unauthenticated requests", async ({ request }) => {
  const res = await request.get("/api/cron/follow-ups");
  expect(res.status()).toBe(401);
});

test("previewing a delay leaves the daily schedule unchanged", async ({ page }) => {
  await login(page);
  await page.goto("/playbooks");
  const panel = page.locator("section").filter({ hasText: "Automatic follow-ups" });
  const status = panel.getByText(/^Daily (schedule off|at 13:00 UTC)/);
  const original = await status.innerText();
  const select = panel.getByLabel("Days since last contact");
  const days = (await select.inputValue()) === "7" ? "30" : "7";
  await select.selectOption(days);
  await panel.getByRole("button", { name: "Preview", exact: true }).click();
  await expect(panel.getByText(new RegExp(days + "-day preview"))).toBeVisible();
  await expect(status).toHaveText(original);
});
