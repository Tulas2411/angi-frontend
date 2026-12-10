import { createServer, type Server } from "node:http";
import { mkdir } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { HOME_BY_ROLE } from "../../src/features/auth/roles";
import type { RoleCode } from "../../src/features/auth/types";

let server: Server;
let backendCalls = 0;
test.beforeAll(async () => {
  server = createServer(async (req, res) => {
    backendCalls++;
    if (req.url !== "/api/v1/auth/login" || req.method !== "POST") {
      res.writeHead(500).end();
      return;
    }
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(Buffer.from(chunk));
    const { email } = JSON.parse(Buffer.concat(chunks).toString()) as {
      email: string;
    };
    const role = email.split("@")[0] as RoleCode;
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        success: true,
        errorCode: null,
        message: null,
        data: {
          accessToken: "home-local-access",
          refreshToken: "home-local-refresh",
          accessTokenExpiresAt: new Date(Date.now() + 900000).toISOString(),
          refreshTokenExpiresAt: new Date(
            Date.now() + 2592000000,
          ).toISOString(),
          user: {
            id: 22,
            email,
            displayName: "Homepage test",
            avatarUrl: null,
            status: "active",
            needsPreferenceSurvey: null,
            role,
          },
        },
      }),
    );
  });
  await new Promise<void>((resolve) =>
    server.listen(5164, "127.0.0.1", resolve),
  );
});
test.afterAll(async () => {
  await new Promise<void>((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  );
});
test.beforeEach(async ({ context }) => {
  backendCalls = 0;
  await context.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/api/locations/provinces")
      return route.fulfill({
        json: {
          success: true,
          data: [
            { code: 1, name: "Thành phố Hà Nội" },
            { code: 48, name: "Thành phố Đà Nẵng" },
          ],
        },
      });
    const host = url.hostname;
    return ["localhost", "127.0.0.1"].includes(host)
      ? route.continue()
      : route.abort();
  });
});

test("the planner leads the page and every feature links to its real route", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Chuyến đi ngon,bắt đầu từ đây.",
  );
  // The real planner is the first thing on the page.
  await expect(page.locator("#tao-lo-trinh .home-quick-form")).toBeVisible();
  for (const verb of ["Nếm", "Xếp", "Hỏi", "Đi"])
    await expect(
      page.getByRole("heading", { name: verb, exact: true, level: 2 }),
    ).toBeAttached();
  await expect(
    page.getByRole("link", { name: "Làm khảo sát khẩu vị" }),
  ).toHaveAttribute("href", "/survey");
  await expect(
    page.locator("main").getByRole("link", { name: "Quay một món" }),
  ).toHaveAttribute("href", "/roll");
  // The last section is the community: reading and writing guides.
  await expect(
    page.locator("main").getByRole("link", { name: "Khám phá cẩm nang" }),
  ).toHaveAttribute("href", "/guides");
  await expect(
    page.locator("main").getByRole("link", { name: "Viết cẩm nang của bạn" }),
  ).toHaveAttribute("href", "/guides/new");
  // The product pieces are labelled examples, and the guest page reads nothing from the API.
  await expect(page.getByText("Ví dụ minh họa")).toHaveCount(4);
  expect(backendCalls).toBe(0);
});

test("auth links work and protected owner routes still require a real session", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .locator("header")
    .getByRole("link", { name: "Đăng nhập", exact: true })
    .click();
  await expect(page).toHaveURL(/\/login$/);
  expect(
    await page
      .locator("h1")
      .evaluate((element) => getComputedStyle(element).fontFamily),
  ).toContain("Fraunces");
  await page.goto("/");
  await page
    .locator("header")
    .getByRole("link", { name: /Tham gia ANGI/ })
    .click();
  await expect(page).toHaveURL(/\/register$/);
  await page.goto("/restaurant/menu");
  await expect(page).toHaveURL(/\/login/);
  expect(backendCalls).toBe(0);
});

for (const role of Object.keys(HOME_BY_ROLE) as RoleCode[]) {
  test(`authenticated ${role} lands on its role destination`, async ({
    request,
  }) => {
    const login = await request.post("/api/auth/login", {
      headers: { Origin: "http://localhost:3001" },
      data: { email: `${role}@angi.example`, password: "Localtest123!" },
    });
    expect(login.status()).toBe(200);
    const home = await request.get("/", { maxRedirects: 0 });
    const body = await home.text();
    // Owners and moderators are sent to their workspace (src/app/page.tsx).
    if (role === "RESTAURANT_OWNER" || role === "MOD") {
      expect(home.headers().location ?? body).toContain(HOME_BY_ROLE[role]);
      expect(body).not.toContain('id="home-planner-title"');
    } else {
      // Travelers and Administrators see the homepage in its signed-in state.
      expect(home.status()).toBe(200);
      expect(body).toContain('id="home-planner-title"');
      expect(body).toContain("Homepage test");
      expect(body).not.toContain("Tham gia ANGI");
    }
    expect(body).not.toContain("home-local-access");
    expect(backendCalls).toBe(1);
  });
}

async function readyForScreenshot(page: Page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  for (const image of await page.locator("main img:visible").all()) {
    await image.scrollIntoViewIfNeeded();
    await expect(image).toHaveJSProperty("complete", true);
    expect(
      await image.evaluate((element: HTMLImageElement) => element.naturalWidth),
    ).toBeGreaterThan(0);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
}

for (const width of [1440, 768, 390, 320]) {
  test(`homepage fits ${width}px with local photos and shared fonts`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 960 });
    let mapboxRequests = 0;
    page.on("request", (request) => {
      if (/mapbox\.(com|cn)/.test(request.url())) mapboxRequests++;
    });
    await page.goto("/");
    await readyForScreenshot(page);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    const fonts = await page.locator("h1").evaluate((element) => ({
      family: getComputedStyle(element).fontFamily,
      background: getComputedStyle(document.body).backgroundColor,
    }));
    expect(fonts.family).toContain("Fraunces");
    expect(fonts.background).toBe("rgb(244, 239, 231)");
    await mkdir("artifacts/homepage", { recursive: true });
    await page.screenshot({
      path: `artifacts/homepage/home-${width}.png`,
      fullPage: true,
      animations: "disabled",
    });
    expect(mapboxRequests).toBe(0);
    expect(backendCalls).toBe(0);
  });
}
