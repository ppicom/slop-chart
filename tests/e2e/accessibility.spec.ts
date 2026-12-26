import { test, expect, type Page } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";

async function audit(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect
    .soft(
      violations.map((v) => ({
        rule: v.id,
        items: v.nodes.slice(0, 3).map((n) => ({ target: n.target, check: n.failureSummary })),
      })),
    )
    .toEqual([]);
}

test("scoreboard, flag dialog, activity and sign-up meet automated accessibility checks", async ({
  page,
}) => {
  await page.goto("/");
  const flag = page.getByRole("button", { name: "Flag Slop", exact: true });
  await flag.waitFor();
  await audit(page);
  await flag.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByLabel("Teammate")).toBeFocused();
  await audit(page);
  await page.keyboard.press("Escape");
  await expect(flag).toBeFocused();
  await page.getByRole("link", { name: "Activity", exact: true }).click();
  await page.locator("article").first().waitFor();
  await audit(page);
  await page.goto("/signup");
  await page.getByLabel("Display name").waitFor();
  await audit(page);
});
