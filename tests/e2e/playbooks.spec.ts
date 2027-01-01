import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test("preview a customized sequence and cancel without changing the template", async ({
  page,
}) => {
  await login(page);
  await page.goto("/playbooks");
  const template = page
    .getByRole("article")
    .filter({ hasText: "First outreach" });
  await template.getByRole("button", { name: "Customize" }).click();
  await expect(page.getByLabel("Playbook name")).toHaveValue(
    "Copy of First outreach",
  );
  await page.getByLabel("Task 1", { exact: true }).fill("Call the sponsor");
  await page.getByRole("button", { name: "Add task", exact: true }).click();
  await expect(page.getByLabel("Task 4")).toBeVisible();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(template).toContainText("Send intro sponsorship email");
  await expect(
    template.getByRole("button", { name: "Apply playbook" }),
  ).toBeDisabled();
  await page
    .getByRole("combobox", { name: "Company", exact: true })
    .selectOption({ index: 1 });
  await expect(
    template.getByRole("button", { name: "Apply playbook" }),
  ).toBeEnabled();
});
