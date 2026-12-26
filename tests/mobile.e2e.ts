import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
test.beforeEach(async ({ page }) => {
  await page.route("https://tile.openstreetmap.org/**", (r) => r.abort());
  await page.goto("./");
});
for (const [width, height] of [
  [320, 568],
  [390, 844],
  [430, 932],
  [844, 390],
  [1024, 768],
]) {
  test("navigation " + width, async ({ page }) => {
    await page.setViewportSize({ width, height });
    for (const name of ["Home", "History", "Settings", "Ride"]) {
      await page.getByRole("navigation").getByRole("button", { name }).click();
      await expect(page.locator("h1")).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    }
  });
}
test("accessibility and layout", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "test-results/home-" + test.info().project.name + ".png",
  });
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(
    results.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
  ).toEqual([]);
});
test("recover and finish offline", async ({ page, context, browserName }) => {
  // WebKit's offline emulation blocks navigation before the worker can respond.
  const webkit = browserName === "webkit";
  const url = webkit ? "/offline/" : "./";
  if (webkit) await page.goto(url);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.evaluate(() => {
    Object.defineProperty(navigator.geolocation, "watchPosition", {
      value: (success: PositionCallback) => {
        const send = (longitude: number) =>
          success({
            timestamp: Date.now(),
            coords: {
              latitude: 0,
              longitude,
              accuracy: 3,
              speed: 5,
              altitude: null,
            },
          } as GeolocationPosition);
        window.addEventListener("test-fix", () => send(0.0001));
        setTimeout(() => send(0), 100);
        return 1;
      },
    });
  });
  await page.getByText("Start ride").click();
  await expect(page.getByText("GPS ready")).toBeVisible();
  await page.waitForTimeout(500);
  await page.evaluate(() => window.dispatchEvent(new Event("test-fix")));
  await expect(page.locator(".metrics")).toContainText("0.01", {
    timeout: 8000,
  });
  await page.getByText("Pause", { exact: true }).click();
  await page.getByText("Page 2").click();
  await page.getByText("Resume").click();
  await page.waitForTimeout(400);
  if (webkit) await context.request.post("/disconnect");
  else await context.setOffline(true);
  await page.goto(url);
  await expect(page.getByText(/Recovered the saved ride/)).toBeVisible();
  await expect(page.locator(".metrics")).toContainText("0.01");
  page.on("dialog", (d) => d.accept());
  await page.getByText("Finish", { exact: true }).click();
  await expect(page.getByText("Export GPX")).toBeVisible();
  await page.goto(url);
  await page.getByRole("button", { name: "History" }).click();
  await expect(page.getByText("Bike ride")).toHaveCount(1);
});
test("GPX validation and route persistence", async ({ page }) => {
  await page.getByText("Saved routes").click();
  const input = page.locator("input[type=file]");
  const file = (data: string) => ({
    name: "test.gpx",
    mimeType: "application/gpx+xml",
    buffer: Buffer.from(data),
  });
  await input.setInputFiles(file('<gpx><trkpt lat="200" lon="0"/></gpx>'));
  await expect(page.getByRole("alert")).toBeVisible();
  await page.getByText("Close").click();
  await input.setInputFiles(
    file(
      '<gpx><rte><name>Loop</name><rtept lat="0" lon="0"/><rtept lat="0" lon="0.01"/></rte></gpx>',
    ),
  );
  await expect(page.getByText("1.11 km")).toBeVisible();
  await page.goto("./");
  await page.getByText("Saved routes").click();
  await expect(page.getByText("Loop")).toBeVisible();
});
