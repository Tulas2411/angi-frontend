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
/** The query of the last guide list the homepage asked for (BLOG-01). */
let guidesQuery: URLSearchParams | null = null;
test.beforeEach(async ({ context }) => {
  backendCalls = 0;
  guidesQuery = null;
  await context.route("**/*", (route) => {
    const url = new URL(route.request().url());
    // The guide open in the homepage reader (BLOG-03): its story and its roadmap.
    if (url.pathname === "/api/backend/blogs/45")
      return route.fulfill({
        json: {
          success: true,
          errorCode: null,
          message: null,
          data: {
            id: 45,
            title: "Hành trình 3 ngày ăn ở Đà Nẵng",
            slug: "hanh-trinh-3-ngay-an-o-da-nang",
            excerpt: "Mì Quảng, bánh xèo và hải sản ven biển.",
            coverUrl: null,
            author: { id: 7, displayName: "Lan Anh", avatarUrl: null },
            hasRoadmap: true,
            likeCount: 56,
            commentCount: 12,
            viewCount: 900,
            publishedAt: "2026-11-10T08:00:00Z",
            content:
              "<p>Sáng đầu tiên mình ăn mì Quảng ếch ở chợ Hàn.</p><p>Chiều ra biển Mỹ Khê ăn ốc.</p>",
            images: [],
            roadmapId: 88,
            roadmapSnapshot: {
              roadmapId: 88,
              title: "3 ngày ăn sập Đà Nẵng",
              startDate: null,
              numDays: 3,
              totalCost: 750000,
              capturedAt: "2026-11-10T08:00:00Z",
              days: [
                {
                  dayNumber: 1,
                  items: [
                    {
                      mealSlot: "breakfast",
                      dishId: 1,
                      dishName: "Mì Quảng ếch",
                      price: 45000,
                      restaurantId: 3,
                      restaurantName: "Mì Quảng Bà Mua",
                      address: "Đà Nẵng",
                    },
                  ],
                },
              ],
            },
            likedByMe: false,
            isMine: false,
            updatedAt: "2026-11-10T08:00:00Z",
          },
        },
      });
    // The popular guides of the community section, answered here so no backend is needed.
    if (url.pathname === "/api/backend/blogs") {
      guidesQuery = url.searchParams;
      return route.fulfill({
        json: {
          success: true,
          errorCode: null,
          message: null,
          data: {
            items: [
              {
                id: 45,
                title: "Hành trình 3 ngày ăn ở Đà Nẵng",
                slug: "hanh-trinh-3-ngay-an-o-da-nang",
                excerpt: "Mì Quảng, bánh xèo và hải sản ven biển.",
                coverUrl: null,
                author: { id: 7, displayName: "Lan Anh", avatarUrl: null },
                hasRoadmap: true,
                likeCount: 56,
                commentCount: 12,
                viewCount: 900,
                publishedAt: "2026-11-10T08:00:00Z",
              },
            ],
            page: 1,
            pageSize: 4,
            totalItems: 1,
            totalPages: 1,
          },
        },
      });
    }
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
  // The last section is the community: the most engaged guides, then the full list.
  await expect(
    page.getByRole("list", { name: "Cẩm nang được quan tâm nhất" }),
  ).toContainText("Hành trình 3 ngày ăn ở Đà Nẵng");
  expect(guidesQuery?.get("sort")).toBe("popular");
  expect(guidesQuery?.get("pageSize")).toBe("4");
  // The first guide is open for reading: its story, its roadmap and the way to the rest.
  const reader = page.getByRole("article", {
    name: "Hành trình 3 ngày ăn ở Đà Nẵng",
  });
  await expect(reader).toContainText("Sáng đầu tiên mình ăn mì Quảng ếch");
  await expect(reader).toContainText("3 ngày ăn sập Đà Nẵng");
  await expect(
    reader.getByRole("link", { name: "Đọc tiếp bài viết" }),
  ).toHaveAttribute("href", "/guides/45");
  await expect(
    page.locator("main").getByRole("link", { name: "Xem thêm cẩm nang" }),
  ).toHaveAttribute("href", "/guides?sort=popular");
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
