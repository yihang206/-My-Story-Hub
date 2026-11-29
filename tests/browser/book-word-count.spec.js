import { test, expect as baseExpect } from "@playwright/test";
import { fixture, signIn, ids } from "./fixtures.js";
import fs from "node:fs/promises";
test.use({ browserName: process.env.STORY_TEST_BROWSER || "chromium" });
test.setTimeout(process.env.STORY_TEST_BROWSER === "webkit" ? 90000 : 60000);
const expect = baseExpect.configure({
  timeout: process.env.STORY_TEST_BROWSER === "webkit" ? 20000 : 5000,
});

test("book total sums published sections and opening but excludes drafts", async ({
  page,
}) => {
  const f = await fixture(page, { role: "reader" });
  f.tables.sections.push({
    id: "other",
    chapter_id: ids.chapter,
    title: "合成后续",
    is_published: true,
    word_count: 2000,
  });
  f.tables.sections.push({
    id: "draft",
    chapter_id: ids.chapter,
    title: "合成草稿",
    is_published: false,
    word_count: 99999,
  });
  f.tables.volumes.push({
    id: "opening-volume",
    work_id: ids.work,
    title: "楔子",
    entry_type: "prologue",
    is_published: true,
  });
  f.tables.chapters.push({
    id: "opening-chapter",
    volume_id: "opening-volume",
    title: "合成楔子",
    status: "published",
  });
  f.tables.sections.push({
    id: "opening-section",
    chapter_id: "opening-chapter",
    title: "合成楔子",
    is_published: true,
    word_count: 300,
  });
  await signIn(page);
  await expect(page.locator(".art-word-count")).toHaveText("已发布 3,534 字");
  await page.getByRole("button", { name: "作品", exact: true }).click();
  await expect(page.locator("#shell")).toHaveAttribute("data-view", "library");
  await expect(page.locator(".art-word-count")).toHaveText("已发布 3,534 字");
  expect(f.writes).toHaveLength(0);
});

test("focus refresh updates totals for publication and withdrawal without counting revision drafts", async ({
  page,
}) => {
  const f = await fixture(page, { role: "reader" });
  f.tables.section_drafts.push({
    section_id: ids.section,
    title: "修订草稿",
    content: "未发布的很长草稿".repeat(100),
  });
  await signIn(page);
  await expect(page.locator(".art-word-count")).toHaveText("已发布 1,234 字");
  f.tables.sections[0].word_count = 2000;
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(page.locator(".art-word-count")).toHaveText("已发布 2,000 字");
  f.tables.sections[0].is_published = false;
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(page.locator(".art-word-count")).toHaveText("已发布 0 字");
});

test("count failure keeps the book available and does not display a false zero", async ({
  page,
}) => {
  await fixture(page, { role: "reader" });
  let fail = true;
  await page.route("**/rest/v1/rpc/get_story_published_word_counts", (route) =>
    fail
      ? route.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({ message: "offline" }),
        })
      : route.fallback(),
  );
  await signIn(page);
  await expect(page.locator(".art-book")).toBeVisible();
  await expect(page.locator(".art-word-count")).toHaveText("字数暂时无法加载");
  fail = false;
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(page.locator(".art-word-count")).toHaveText("已发布 1,234 字");
});

test("publishing a section updates the book count on returning home", async ({
  page,
}) => {
  const f = await fixture(page);
  f.tables.sections[0].is_published = false;
  await signIn(page);
  await expect(page.locator(".art-word-count")).toHaveText("已发布 0 字");
  await page.evaluate((id) => (location.hash = `#/studio/${id}`), ids.work);
  await page.locator("#draft-content").fill("合成新正文。");
  page.once("dialog", (dialog) => dialog.accept());
  await page.locator("#publish-section").click();
  await expect(page.locator("#toast")).toContainText("当前小节已发布");
  await page.getByRole("button", { name: "首页", exact: true }).click();
  await expect(page.locator(".art-word-count")).toHaveText("已发布 6 字");
});

for (const [width, height] of [
  [1440, 900],
  [1180, 820],
  [1024, 768],
  [820, 1180],
  [390, 844],
])
  test(`book count fits existing card ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const f = await fixture(page);
    f.tables.sections[0].word_count = 56789;
    await signIn(page);
    await expect(page.locator(".art-word-count")).toHaveText(
      "已发布 56,789 字",
    );
    const box = await page.locator(".art-word-count").boundingBox(),
      card = await page.locator(".art-book").boundingBox();
    expect(box.y + box.height).toBeLessThanOrEqual(card.y + card.height + 1);
    expect(box.x + box.width).toBeLessThanOrEqual(card.x + card.width + 1);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const dir = new URL("../../../screenshots/", import.meta.url);
    await fs.mkdir(dir, { recursive: true });
    await page.screenshot({
      path: new URL(
        `book-word-count-${width}x${height}.png`,
        dir,
      ).pathname.replace(/^\/(\w:)/, "$1"),
      fullPage: true,
    });
  });
