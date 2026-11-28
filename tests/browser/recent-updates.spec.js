import { test, expect as baseExpect } from "@playwright/test";
import { fixture, signIn, ids } from "./fixtures.js";
import fs from "node:fs/promises";
test.use({ browserName: process.env.STORY_TEST_BROWSER || "chromium" });
test.setTimeout(process.env.STORY_TEST_BROWSER === "webkit" ? 90000 : 60000);
const expect = baseExpect.configure({
  timeout: process.env.STORY_TEST_BROWSER === "webkit" ? 20000 : 5000,
});
function sections(f) {
  f.tables.sections[0].title = "最早小节";
  f.tables.sections[0].updated_at = "2026-11-20T00:00:00Z";
  for (let i = 1; i <= 3; i++)
    f.tables.sections.push({
      id: `a0000000-0000-4000-8000-00000000000${i}`,
      chapter_id: ids.chapter,
      title: `最近小节${i}`,
      content: Array(30).fill("合成后续正文。").join("\n\n"),
      is_published: true,
      sort_order: 10 + i * 10,
      updated_at: `2026-11-${20 + i}T00:00:00Z`,
    });
}

test("recent updates lists three individual sections and opens the chosen section", async ({
  page,
}) => {
  const f = await fixture(page, { role: "reader" });
  sections(f);
  await signIn(page);
  await expect(page.locator(".recent-section-title")).toHaveText([
    "最近小节3",
    "最近小节2",
    "最近小节1",
  ]);
  await expect(page.locator(".recent-section-context").first()).toContainText(
    "测试章节 · 风的来处",
  );
  await page.locator("[data-recent-updates] .art-update").first().click();
  await expect(page).toHaveURL(/a0000000-0000-4000-8000-000000000003/);
  await expect
    .poll(async () =>
      Math.abs(
        (await page
          .locator('[data-section="a0000000-0000-4000-8000-000000000003"]')
          .evaluate((el) => el.getBoundingClientRect().top)) -
          (await page
            .locator(".reader-toolbar")
            .evaluate((el) => el.getBoundingClientRect().height)) -
          24,
      ),
    )
    .toBeLessThan(5);
});

test("drafts and unpublished parents stay out of recent updates even for admins and preview", async ({
  page,
}) => {
  const f = await fixture(page);
  sections(f);
  f.tables.sections.push({
    id: "private",
    chapter_id: ids.chapter,
    title: "不可显示的草稿小节",
    is_published: false,
    updated_at: "2030-01-01",
  });
  const hiddenChapter = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
  f.tables.chapters.push({
    id: hiddenChapter,
    volume_id: ids.volume,
    title: "未发布章节",
    status: "draft",
  });
  f.tables.sections.push({
    id: "parent-hidden",
    chapter_id: hiddenChapter,
    title: "不可显示的父章草稿",
    is_published: true,
    updated_at: "2030-01-01",
  });
  await signIn(page);
  await expect(page.locator("[data-recent-updates]")).not.toContainText(
    "不可显示",
  );
  await expect(page.locator(".recent-section-title")).toHaveText([
    "最近小节3",
    "最近小节2",
    "最近小节1",
  ]);
  await page.getByLabel("个人菜单").click();
  await page.getByRole("button", { name: "读者视角预览", exact: true }).click();
  await expect(page.locator(".recent-section-title")).toHaveText([
    "最近小节3",
    "最近小节2",
    "最近小节1",
  ]);
  expect(f.writes).toHaveLength(0);
});

test("returning focus refreshes just the recent list and leaving home removes its refresh listener", async ({
  page,
}) => {
  const f = await fixture(page, { role: "reader" });
  sections(f);
  await signIn(page);
  await page.evaluate(
    () => (window.originalShell = document.querySelector("#shell")),
  );
  f.tables.sections[0].updated_at = "2030-01-01T00:00:00Z";
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(page.locator(".recent-section-title").first()).toHaveText(
    "最早小节",
  );
  expect(
    await page.evaluate(
      () => window.originalShell === document.querySelector("#shell"),
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "作品", exact: true }).click();
  await expect(page.locator("#shell")).toHaveAttribute("data-view", "library");
  let recentRequests = 0;
  page.on("request", (r) => {
    if (
      r.url().includes("sections?") &&
      new URL(r.url()).searchParams.get("select")?.includes("chapters!inner")
    )
      recentRequests++;
  });
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await page.waitForTimeout(150);
  expect(recentRequests).toBe(0);
  expect(
    f.requests.filter((r) => r.path.endsWith("story-frame.webp")),
  ).toHaveLength(1);
});

test("recent failure leaves the homepage available and its local retry recovers", async ({
  page,
}) => {
  await fixture(page, { role: "reader" });
  let fail = true;
  await page.route("**/rest/v1/sections?**", (route) => {
    if (
      new URL(route.request().url()).searchParams
        .get("select")
        ?.includes("chapters!inner") &&
      fail
    )
      return route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ message: "offline" }),
      });
    return route.fallback();
  });
  await signIn(page);
  await expect(page.locator(".art-book")).toBeVisible();
  await expect(page.locator("[data-recent-updates]")).toContainText(
    "暂时无法加载",
  );
  fail = false;
  await page.locator("[data-recent-retry]").click();
  await expect(page.locator(".recent-section-title")).toHaveText("测试小节");
});

for (const [width, height] of [
  [1440, 900],
  [1180, 820],
  [1024, 768],
  [820, 1180],
  [390, 844],
])
  test(`recent section titles remain visible at ${width}x${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    const f = await fixture(page, { role: "reader" });
    sections(f);
    await signIn(page);
    await expect(page.locator(".recent-section-title")).toHaveText([
      "最近小节3",
      "最近小节2",
      "最近小节1",
    ]);
    expect(
      await page
        .locator("[data-recent-updates] li")
        .last()
        .evaluate(
          (el) =>
            el.getBoundingClientRect().bottom <=
            el.closest("ul").getBoundingClientRect().bottom + 1,
        ),
    ).toBe(true);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const dir = new URL("../../../screenshots/", import.meta.url);
    await fs.mkdir(dir, { recursive: true });
    await page.screenshot({
      path: new URL(
        `recent-sections-${width}x${height}.png`,
        dir,
      ).pathname.replace(/^\/(\w:)/, "$1"),
      fullPage: true,
    });
  });
