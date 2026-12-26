import { test, expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";

const password = "test-a-very-long-password";
const byButton = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: !["Switch teams", "Select round"].includes(name) });
const byLink = (page: Page, name: string) => page.getByRole("link", { name, exact: true });

async function signup(page: Page, name: string, email: string) {
  await page.getByLabel("Display name").fill(name);
  await page.getByLabel("Email address").fill(email);
  await page.locator("#password").fill(password);
  await byButton(page, "Create account").click();
}

async function createTeam(page: Page, name: string, monthly = false) {
  await byButton(page, "Create a team").click();
  await page.getByLabel("Team name").fill(name);
  if (monthly) await page.getByLabel("Round length").selectOption("monthly");
  await byButton(page, "Create team").click();
  await expect(
    page.getByRole("heading", { name: monthly ? "Monthly Showdown" : "Weekly Showdown" }),
  ).toBeVisible();
  await expect(byButton(page, "Switch teams")).toContainText(name);
}

test("try a flag, undo, filter results, see previous rounds and open sign-up", async ({ page }) => {
  const errors: Error[] = [];
  page.on("pageerror", (e) => errors.push(e));
  await page.goto("/");
  await expect(page.getByText("Weekly Showdown")).toBeVisible();
  await byButton(page, "Flag Slop").click();
  await page.getByLabel("Teammate").selectOption("maya");
  await page.getByText("Word salad", { exact: true }).click();
  await page.getByPlaceholder("What gave it away?").fill("Three adjectives per noun");
  await byButton(page, "Flag for +1 point").click();
  await expect(page.getByText("Maya Chen got +1 slop point!")).toBeVisible();
  await expect(page.getByRole("row", { name: /Maya Chen/ })).toContainText("15");
  await page.reload();
  await page.getByText("Three adjectives per noun").click();
  await expect(page.locator("article").first()).toContainText("Word salad");
  await byButton(page, "Undo flag for Maya Chen").first().click();
  await expect(page.getByText("Three adjectives per noun")).toHaveCount(0);
  await page.getByLabel("Filter by recipient").selectOption("maya");
  await expect(page.locator("article").first()).toContainText("Maya Chen");
  await byLink(page, "Scoreboard").click();
  await byButton(page, "Select round").click();
  await page.getByRole("button", { name: /Round 11/ }).click();
  await expect(page.getByText(/Final scores ·/)).toBeVisible();
  await byButton(page, "Back to live").click();
  await byButton(page, "Invite").click();
  await page.getByRole("dialog").getByRole("link", { name: "Create an account" }).click();
  await expect(page.locator("h1")).toHaveText("Create an account");
  expect(errors).toEqual([]);
});

test("the demo can flag and reset when browser storage is blocked", async ({ page }) => {
  const errors: Error[] = [];
  page.on("pageerror", (e) => errors.push(e));
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("Storage is blocked.", "SecurityError");
      },
    });
  });
  await page.goto("/demo/activity?round=99999");
  await expect(page.getByLabel("Filter by round")).toHaveValue("12");
  await expect(page.locator("article").first()).toBeVisible();
  await byLink(page, "Scoreboard").click();
  await byButton(page, "Flag Alex Morgan").click();
  await byButton(page, "Flag for +1 point").click();
  const leader = page.getByRole("row", { name: /Alex Morgan/ });
  await expect(leader).toContainText("19");
  await byButton(page, "Switch teams").click();
  await byButton(page, "Reset demo").click();
  await expect(leader).toContainText("18");
  expect(errors).toEqual([]);
});

test("two teammates sign up, flag, close, schedule, settle, switch teams and sign back in", async ({
  page,
  browser,
}) => {
  const errors: Error[] = [];
  const ownerEmail = randomUUID() + "@example.test";
  page.on("pageerror", (e) => errors.push(e));
  const other = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  other.on("pageerror", (e) => errors.push(e));
  await page.goto("/signup");
  await signup(page, "Sofia", ownerEmail);
  await byButton(page, "Edit profile").click();
  await byButton(page, "panda").click();
  await byButton(page, "Save profile").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await createTeam(page, "Fireflies");
  await byButton(page, "Invite teammates").click();
  await byButton(page, "Create invite link").click();
  const link = await page.getByLabel("Invite link", { exact: true }).inputValue();
  await byButton(page, "Close dialog").click();
  await other.goto(link);
  await byLink(other, "Create account").click();
  await signup(other, "Lucas", randomUUID() + "@example.test");
  await byButton(other, "Join team").click();
  await expect(other.locator("tbody")).toContainText("Sofia");
  await expect(page.locator("tbody")).toContainText("Lucas");
  await byButton(other, "Flag Sofia").click();
  await other.getByPlaceholder("What gave it away?").fill("Made up a package");
  await byButton(other, "Flag for +1 point").click();
  await expect(other.locator("tbody tr").first()).toContainText("Sofia");
  await expect(page.getByText("Made up a package")).toBeVisible();
  await byLink(page, "Team").click();
  await byButton(page, "Edit team settings").click();
  await page.getByLabel("Round length").selectOption("custom");
  await page.getByLabel("Days per round").fill("11");
  await page.getByLabel("What should they do?").fill("Buy pizza for everyone");
  await byButton(page, "Save changes").click();
  await expect(page.getByText("Next round · 11-day")).toBeVisible();
  await byButton(page, "End round now").click();
  await byButton(page, "Confirm").click();
  await expect(page.getByText("11-day round")).toBeVisible();
  await byLink(page, "History").click();
  await byButton(page, "Final scores").click();
  await expect(page.locator("tbody tr").first()).toContainText("Sofia");
  await byButton(page, "View treat").click();
  await byButton(page, "Invite the team").click();
  await page.getByLabel("Date and time").fill("2035-02-01T14:00");
  await page.getByLabel("What’s planned?").fill("Lunch at the video lounge");
  await page.getByLabel("Meeting link").fill("https://example.test/meet");
  await byButton(page, "Post invitation").click();
  await expect(byButton(page, "View invitation")).toBeVisible();
  await expect(byButton(other, "View invitation")).toBeVisible();
  await byButton(other, "View invitation").click();
  await expect(other.getByRole("link", { name: "Join meeting" })).toHaveAttribute(
    "href",
    "https://example.test/meet",
  );
  await expect(byButton(other, "Mark as settled")).toHaveCount(0);
  const event = other.waitForEvent("download");
  await byLink(other, "Add to calendar").click();
  expect((await event).suggestedFilename()).toMatch(/\.ics$/);
  await byButton(page, "View invitation").click();
  await byButton(page, "Mark as settled").click();
  await expect(page.getByText("Settled", { exact: true })).toBeVisible();
  await byButton(other, "Close dialog").click();
  await expect(byButton(other, "View invitation")).toHaveCount(0);
  await byButton(page, "Switch teams").click();
  await createTeam(page, "Owls", true);
  await byButton(page, "Switch teams").click();
  await byLink(page, "Fireflies").click();
  await expect(page.locator("h1")).toHaveText("11-day Showdown");
  await byButton(page, "Account menu").click();
  await byButton(page, "Edit profile").click();
  await page.getByLabel("Display name").fill("Sofi");
  await byButton(page, "fox").click();
  await byButton(page, "Save profile").click();
  await expect(page.locator("tbody")).toContainText("Sofi");
  await byButton(page, "Account menu").click();
  await byButton(page, "Sign out").click();
  await page.getByLabel("Email address").fill(ownerEmail);
  await page.locator("#password").fill(password);
  await byButton(page, "Sign in").click();
  await expect(page.locator("h1")).toHaveText("11-day Showdown");
  await byLink(page, "Team").click();
  await byButton(page, "Manage Lucas").click();
  await byButton(page, "Remove from team").click();
  await byButton(page, "Confirm").click();
  await expect(other.locator("tbody")).toHaveCount(0);
  await expect(other.getByRole("alert")).toContainText("not found");
  await byLink(other, "Home").click();
  await expect(byButton(other, "Create a team")).toBeVisible();
  expect(errors).toEqual([]);
  await other.close();
});

test("changing a password keeps this device signed in and revokes other sessions", async ({
  page,
  request,
  baseURL,
}) => {
  const email = randomUUID() + "@example.test";
  const updated = "changed-for-this-test";
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/signup");
  await signup(page, "Robin", email);
  await byButton(page, "Edit profile").click();
  const login = (value: string) =>
    request.post("/api/auth/sign-in/email", {
      headers: { origin: baseURL! },
      data: { email, password: value },
    });
  const otherSession = async () => (await (await request.get("/api/session")).json()).user;
  expect((await login(password)).ok()).toBe(true);
  expect((await otherSession()).email).toBe(email);
  await byButton(page, "Change password").click();
  await page.getByLabel("Current password").fill("incorrect-test-password");
  await page.getByLabel("New password", { exact: true }).fill(updated);
  await page.getByLabel("Confirm new password").fill("a-typo-in-the-password");
  await byButton(page, "Save password").click();
  await expect(page.getByRole("alert")).toContainText("don’t match");
  await page.getByLabel("Confirm new password").fill(updated);
  await byButton(page, "Save password").click();
  await expect(page.getByRole("alert")).toContainText(/invalid password|incorrect/i);
  expect((await otherSession()).email).toBe(email);
  await page.getByLabel("Current password").fill(password);
  await byButton(page, "Save password").click();
  await expect(page.getByText("Password changed. Other sessions signed out.")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Hi, Robin!" })).toBeVisible();
  expect(await otherSession()).toBeNull();
  expect((await login(updated)).status()).toBe(200);
  expect((await otherSession()).email).toBe(email);
});

test("navigation and dialogs fit small phones and tablets", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Weekly Showdown")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  for (const width of [
    320, 360, 375, 390, 430, 480, 580, 640, 760, 820, 960, 961, 1024, 1060, 1181, 1280, 1440,
  ]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  await page.setViewportSize({ width: 320, height: 640 });
  await byButton(page, "Flag Slop").click();
  await expect(page.getByRole("dialog")).toBeInViewport();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await byButton(page, "Switch teams").click();
  await expect(byButton(page, "Join a team")).toBeInViewport({ ratio: 1 });
});

test("long team names and high scores stay readable on phones", async ({ page }) => {
  const id = randomUUID();
  const me = { id: "me", name: "N".repeat(40), avatar: "fox", points: 1123, rank: 1 };
  const team = {
    id,
    name: "W".repeat(48),
    ownerId: me.id,
    cadence: "monthly",
    days: 7,
    topCount: 3,
    timeZone: "UTC",
    penance: "Share the funniest AI-generated stock image in the next virtual team meeting",
  };
  const round = {
    ...team,
    number: 144,
    startsAt: new Date().toISOString(),
    endsAt: new Date(Date.now() + 36 * 3600000).toISOString(),
  };
  await page.route("**/api/session", (route) => route.fulfill({ json: { user: me, teams: [team] } }));
  await page.route("**/api/teams/" + id, (route) =>
    route.fulfill({
      json: {
        team,
        round,
        standings: [me, { id: "other", name: "O".repeat(40), points: 987, rank: 2, avatar: "robot" }],
        latest: [],
        pending: null,
      },
    }),
  );
  await page.route("**/api/teams/" + id + "/events", (route) => route.fulfill({ status: 204 }));
  await page.goto("/");
  await expect(page.getByText("Monthly Showdown")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  for (const width of [
    320, 360, 375, 390, 430, 480, 580, 640, 760, 820, 960, 961, 1024, 1060, 1181, 1280, 1440,
  ]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const brand = await page.locator(".brand").boundingBox();
    const teamButton = await byButton(page, "Switch teams").boundingBox();
    expect(teamButton!.x).toBeGreaterThan(brand!.x + brand!.width);
    const flag = await byButton(page, "Flag " + "O".repeat(40)).boundingBox();
    const number = await page.locator(".points strong").last().boundingBox();
    expect(number!.x + number!.width).toBeLessThan(flag!.x);
    const name = await page.locator(".ranking .player").first().boundingBox();
    expect(name!.x + name!.width).toBeLessThan(number!.x);
  }
  await page.setViewportSize({ width: 320, height: 640 });
  await byButton(page, "Switch teams").click();
  await expect(byButton(page, "Create a team")).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("Escape");
  await byLink(page, "Team").click();
  await expect(page.locator("h1")).toHaveText(team.name);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});
