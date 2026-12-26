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
    for (const name of ["Home", "Coach", "History", "Settings", "Ride"]) {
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
  await expect(page.getByText("Start ride")).toBeEnabled();
  await page.waitForLoadState("networkidle");
  await page.screenshot();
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
  await page.getByText("More metrics").click();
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

test("coach adapts to check-in and saves preferences", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByText("Training coach").click();
  await expect(page.getByText("No recent rides")).toBeVisible();
  await page.getByText("Tired", { exact: true }).click();
  await expect(page.getByText("Take a rest day")).toBeVisible();
  await expect(page.getByText("Recovery spin")).toHaveCount(1);
  await page.getByText("Sore or unwell").click();
  await expect(page.getByText("Rest today")).toBeVisible();
  await expect(page.getByText("Rest", { exact: true })).toHaveCount(7);
  await page.getByText("Fresh", { exact: true }).click();
  await page.getByRole("button", { name: "Moving time", exact: true }).click();
  await expect(page.locator(".trends strong")).toHaveText("0 min");
  await page.getByLabel("Goal").selectOption("Ride farther");
  await page.getByLabel("Planned ride").selectOption("5");
  await page.getByLabel("Planned time").selectOption("45");
  await expect(page.locator(".schedule")).toContainText("45 min");
  await page.getByRole("button", { name: "Wed", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Plan saved");
  await page.reload();
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Coach" })
    .click();
  await expect(page.getByLabel("Goal")).toHaveValue("Ride farther");
  await expect(page.getByLabel("Planned ride")).toHaveValue("5");
  await expect(
    page.getByRole("button", { name: "Wed", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("How do you feel today?")).toBeVisible();
  await page.screenshot();
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(
    results.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
  ).toEqual([]);
});

test("record, repeat and compare a circuit with a drawn map", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    let controller = new AbortController();
    Object.defineProperty(navigator.geolocation, "clearWatch", {
      value: () => controller.abort(),
    });
    Object.defineProperty(navigator.geolocation, "watchPosition", {
      value: (success: PositionCallback) => {
        controller = new AbortController();
        const start = Date.now();
        let i = 0;
        window.addEventListener(
          "point",
          () => {
            success({
              timestamp: start + i * 1000,
              coords: {
                latitude: 0,
                longitude: i++ * 0.0002,
                accuracy: 3,
                speed: 9,
                altitude: 20,
              },
            } as GeolocationPosition);
          },
          { signal: controller.signal },
        );
        return 1;
      },
    });
  });
  await page.reload();
  page.on("dialog", (d) =>
    d.accept(d.type() === "prompt" ? "Lakeside" : undefined),
  );
  const ride = async () => {
    for (let i = 0; i <= 6; i++) {
      await page.evaluate(() => window.dispatchEvent(new Event("point")));
      await expect(page.locator(".metrics")).toContainText(
        (i * 0.02224).toFixed(2),
      );
      if (i === 0) {
        await expect(page.locator(".dial")).toContainText("32.4");
        await page.getByRole("button", { name: "Full map" }).click();
        await expect(page.locator(".map-overlay")).toContainText("32.4 km/h");
        await page.getByRole("button", { name: "Close full map" }).click();
      }
      if (i !== 6) await page.waitForTimeout(950);
    }
  };
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Ride" })
    .click();
  await page.getByLabel("Destination").fill("Tennis court");
  await expect(page.getByText("Apple Maps")).toHaveAttribute(
    "href",
    /mode=cycling/,
  );
  await expect(page.getByText("Google Maps")).toHaveAttribute(
    "href",
    /travelmode=bicycling/,
  );
  await page.getByText("Record circuit").click();
  await ride();
  await page.getByText("Finish", { exact: true }).click();
  await expect(
    page.locator(".leaflet-overlay-pane path[stroke='#007ea6']"),
  ).toHaveAttribute("d", /L/);
  await page.getByLabel("Average power in watts").fill("200");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.locator(".energy")).toContainText("1 kJ");
  await page.getByText("View circuit times").click();
  await expect(page.getByText("Original ride")).toBeVisible();
  await page.getByText("Ride circuit").click();
  await ride();
  await expect(page.getByText("Circuit complete")).toBeVisible();
  await page.getByText("Finish", { exact: true }).click();
  await page.getByText("View circuit times").click();
  await expect(
    page.locator(".row").filter({ hasText: "00:00:06" }),
  ).toHaveCount(2);
});

test("automatic challenges, view score and start a suggested workout", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.getByText("Badges & challenges").click();
  await expect(page.getByRole("button", { name: /Join/ })).toHaveCount(0);
  await expect(page.getByText("Monthly challenge")).toBeVisible();
  await page.getByRole("button", { name: /View .* badge/ }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Done" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  await page.getByText("Badges & challenges").click();
  await expect(
    page.getByRole("progressbar", { name: "Monthly ride days" }),
  ).toBeVisible();
  await expect(
    page.getByRole("progressbar", { name: "Two days out progress" }),
  ).toHaveAttribute("value", "0");
  await page.getByText("Back", { exact: true }).click();
  await page.getByText("Training coach").click();
  await page.getByText("Fresh", { exact: true }).click();
  await expect(page.locator(".score")).toContainText("5");
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Home" })
    .click();
  await page.getByText("Easy spin").click();
  await page.getByText("Start workout").click();
  await expect(page.locator(".guide")).toContainText("00:15:00");
  await expect(page.locator(".dial")).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
});
