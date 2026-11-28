import { test, expect as baseExpect } from "@playwright/test";
import { fixture, signIn, ids } from "./fixtures.js";
import fs from "node:fs/promises";
test.use({ browserName: process.env.STORY_TEST_BROWSER || "chromium" });
test.setTimeout(process.env.STORY_TEST_BROWSER === "webkit" ? 90000 : 60000);
const expect = baseExpect.configure({
  timeout: process.env.STORY_TEST_BROWSER === "webkit" ? 20000 : 5000,
});
const content =
  Array.from(
    { length: 60 },
    (_, i) =>
      `这是第 ${i + 1} 段合成正文，只用于验证阅读位置与脚注展示。${i === 12 ? "合成术语[^1]。" : ""}`,
  ).join("\n\n") +
  "\n\n【脚注】\n\n[^1]: 这是合成的作者注释，不是真实游戏资料。";

test("reader opens and closes footnotes without losing position or changing route", async ({
  page,
}) => {
  const f = await fixture(page, { role: "reader" });
  f.tables.sections[0].content = content;
  await signIn(page);
  await page.evaluate((id) => (location.hash = `#/reader/${id}`), ids.chapter);
  const ref = page.getByRole("button", { name: "查看脚注 1", exact: true });
  await ref.scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => ({
    y: scrollY,
    hash: location.hash,
  }));
  await ref.click();
  await expect(page.locator(".footnote-dialog")).toBeVisible();
  await expect(page.locator(".footnote-dialog")).toContainText(
    "这是合成的作者注释",
  );
  await expect(ref).toHaveAttribute("aria-expanded", "true");
  await page.getByRole("button", { name: "关闭注释", exact: true }).click();
  await expect(page.locator(".footnote-dialog")).toHaveCount(0);
  await expect(ref).toBeFocused();
  expect(await page.evaluate(() => location.hash)).toBe(before.hash);
  expect(
    Math.abs((await page.evaluate(() => scrollY)) - before.y),
  ).toBeLessThan(3);
  await page
    .getByRole("button", { name: "返回脚注 1 的引用位置", exact: true })
    .click();
  await expect(ref).toBeFocused();
  expect(
    await ref.evaluate((el) => el.getBoundingClientRect().top),
  ).toBeGreaterThan(0);
  await expect(page.locator(".author-footnotes [data-paragraph]")).toHaveCount(
    0,
  );
});

test("same labels in separate sections show the correct note", async ({
  page,
}) => {
  const f = await fixture(page, { role: "reader" });
  f.tables.sections[0].content =
    "第一小节术语[^1]。\n\n[^1]: 第一小节的合成说明。";
  f.tables.sections.push({
    id: "99999999-9999-4999-8999-999999999999",
    chapter_id: ids.chapter,
    title: "第二小标题",
    content: "第二小节术语[^1]。\n\n[^1]: 第二小节的合成说明。",
    is_published: true,
    sort_order: 20,
  });
  await signIn(page);
  await page.evaluate((id) => (location.hash = `#/reader/${id}`), ids.chapter);
  const refs = page.getByRole("button", { name: "查看脚注 1", exact: true });
  await expect(refs).toHaveCount(2);
  await refs.nth(1).click();
  await expect(page.locator(".footnote-dialog")).toContainText(
    "第二小节的合成说明",
  );
  await page.keyboard.press("Escape");
  await expect(page.locator(".footnote-dialog")).toHaveCount(0);
  await refs.first().click();
  await expect(page.locator(".footnote-dialog")).toContainText(
    "第一小节的合成说明",
  );
});

test("draft preview opens footnotes and returns to the intact preview", async ({
  page,
}) => {
  const f = await fixture(page);
  await signIn(page);
  await page.evaluate((id) => (location.hash = `#/studio/${id}`), ids.work);
  await page.locator("#draft-content").fill(content);
  await page.locator("#preview-draft").click();
  await page.locator("#dialog .footnote-reference").click();
  await expect(page.locator(".footnote-dialog")).toBeVisible();
  await page.getByRole("button", { name: "关闭注释", exact: true }).click();
  await expect(page.locator("#dialog")).toBeVisible();
  await expect(page.locator("#dialog .author-footnotes")).toBeAttached();
  await page.locator("#dialog-close").click();
  await expect(page.locator("#draft-content")).toHaveValue(content);
  expect(f.writes.some((w) => w.table === "publish_story_section")).toBe(false);
});

test("navigation and logout clear footnote dialogs and private note text", async ({
  page,
}) => {
  const f = await fixture(page, { role: "reader" });
  f.tables.sections[0].content = content;
  await signIn(page);
  await page.evaluate((id) => (location.hash = `#/reader/${id}`), ids.chapter);
  await page.locator(".footnote-reference").click();
  await expect(page.locator(".footnote-dialog")).toBeVisible();
  await page.evaluate(() => (location.hash = "#/home"));
  await expect(page.locator("#shell")).toHaveAttribute("data-view", "home");
  await expect(page.locator(".footnote-dialog")).toHaveCount(0);
  await page.getByLabel("个人菜单").click();
  await page.getByRole("button", { name: "退出登录", exact: true }).click();
  await expect(page.locator("#login-form")).toBeVisible();
  await expect(page.locator("body")).not.toContainText("这是合成的作者注释");
});

for (const [width, height] of [
  [820, 1180],
  [390, 844],
])
  test(`footnote popup fits ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const f = await fixture(page, { role: "reader" });
    f.tables.sections[0].content = content;
    await signIn(page);
    await page.evaluate(
      (id) => (location.hash = `#/reader/${id}`),
      ids.chapter,
    );
    await page.locator(".footnote-reference").click();
    await expect(page.locator(".footnote-dialog")).toBeVisible();
    const box = await page.locator(".footnote-dialog").boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const dir = new URL("../../../screenshots/", import.meta.url);
    await fs.mkdir(dir, { recursive: true });
    await page.screenshot({
      path: new URL(`footnote-${width}x${height}.png`, dir).pathname.replace(
        /^\/(\w:)/,
        "$1",
      ),
    });
  });
