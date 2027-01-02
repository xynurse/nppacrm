import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test("unknown proposal links disclose no destination and do not prompt login", async ({
  request,
}) => {
  const path = "/proposal/" + "a".repeat(32);
  for (const response of [
    await request.get(path, { maxRedirects: 0 }),
    await request.post(path, { form: { open: "yes" }, maxRedirects: 0 }),
  ]) {
    expect(response.status()).toBe(404);
    expect(response.headers().location).toBeUndefined();
  }
});

test("staff can filter proposals and sponsor deliverables", async ({
  page,
}) => {
  await login(page);
  for (const [path, label] of [
    ["/proposals", "Expiring soon"],
    ["/fulfillment", "Overdue"],
  ] as const) {
    await page.goto(path);
    const filter = page.getByRole("button", { name: new RegExp("^" + label) });
    await filter.click();
    await expect(filter).toHaveAttribute("aria-pressed", "true");
  }
});
