import { existsSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:3181";
const crossBrowser = process.env.CROSS_BROWSER === "1";

// Firefox on macOS expects a profile root even on a machine that has never
// run Firefox. Keep it separate from the developer's personal profiles.
function firefoxOptions() {
  if (process.platform !== "darwin") return {};
  const home = resolve("test-results/firefox-home");
  mkdirSync(resolve(home, "Library/Application Support/Firefox/Profiles"), { recursive: true });
  return { env: { ...process.env, HOME: home, CFFIXED_USER_HOME: home } };
}

export default defineConfig({
  testDir: "tests/e2e",
  outputDir: "test-results/playwright",
  workers: 1,
  timeout: 40_000,
  expect: { timeout: 5_000 },
  reporter: "list",
  projects: [
    {
      name: "chromium",
      use: {
        browserName: "chromium",
        channel:
          process.env.CHROME_CHANNEL ||
          (existsSync("/Applications/Google Chrome.app") ? "chrome" : undefined),
      },
    },
    ...(crossBrowser
      ? [
          {
            name: "firefox",
            use: { browserName: "firefox" as const, launchOptions: firefoxOptions() },
          },
          { name: "webkit", use: { browserName: "webkit" as const } },
        ]
      : []),
  ],
  use: {
    baseURL,
    viewport: { width: 1366, height: 900 },
    reducedMotion: "reduce",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  webServer: {
    command: "node tests/browser-server.ts",
    url: baseURL + "/api/health",
    reuseExistingServer: false,
    timeout: 30_000,
    gracefulShutdown: { signal: "SIGTERM", timeout: 10_000 },
  },
});
