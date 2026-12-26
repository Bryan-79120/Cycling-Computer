import { defineConfig } from "@playwright/test";
export default defineConfig({
  testMatch: "**/*.e2e.ts",
  use: { baseURL: "http://127.0.0.1:4173/Cycling-Computer/" },
  webServer: { command: "node tests/server.mjs", port: 4173 },
  projects: [
    {
      name: "chromium",
      use: {
        browserName: "chromium",
        channel: process.env.CI ? undefined : "chrome",
      },
    },
    { name: "webkit", use: { browserName: "webkit" } },
  ],
});
