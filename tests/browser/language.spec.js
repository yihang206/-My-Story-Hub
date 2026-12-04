import { test, expect as baseExpect } from "@playwright/test";
import { fixture, signIn, ids } from "./fixtures.js";
import fs from "node:fs/promises";

test.use({ browserName: process.env.STORY_TEST_BROWSER || "chromium" });
const expect = baseExpect.configure({
  timeout: process.env.STORY_TEST_BROWSER === "webkit" ? 20000 : 5000,
});
test.setTimeout(process.env.STORY_TEST_BROWSER === "webkit" ? 90000 : 60000);
const switchLanguage = async (page, lang) => {
  await page.locator(`#language-switcher [data-language="${lang}"]`).click();
  await expect(page.locator("html")).toHaveAttribute(
    "lang",
    lang === "en" ? "en" : "zh-CN",
  );
  await expect(page.locator("body")).not.toHaveAttribute(
    "data-language-switching",
    "true",
  );
};
async function signInEnglish(page) {
  await page.locator("#email").fill("fixture@example.invalid");
  await page.locator("#password").fill("fixture-password");
  await page.getByRole("button", { name: "Open library", exact: true }).click();
  await expect(
    page.locator("#shell[data-view=home] .art-empty").first(),
  ).toBeVisible();
}

test("login language persists without saving a typed password and translates login errors", async ({
  page,
}) => {
  await fixture(page);
  await page.goto("/");
  await page.locator("#email").fill("fixture@example.invalid");
  await page.locator("#password").fill("incorrect");
  await switchLanguage(page, "en");
  await expect(page.getByLabel("Email", { exact: true })).toHaveValue(
    "fixture@example.invalid",
  );
  await expect(page.getByLabel("Password", { exact: true })).toHaveValue(
    "incorrect",
  );
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(
    "incorrect",
  );
  await page.getByRole("button", { name: "Open library", exact: true }).click();
  await expect(page.locator("#login-message")).toContainText("Sign-in failed:");
  expect(await page.locator(".login-card").innerText()).not.toMatch(
    /[\u3400-\u9fff]/,
  );
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(
    page.getByRole("button", { name: "Open library", exact: true }),
  ).toBeVisible();
  await signInEnglish(page);
});

test("all English story routes are empty and do not fetch Chinese prose or change reading records", async ({
  page,
}) => {
  const f = await fixture(page);
  await signIn(page);
  const before = f.requests.length;
  await switchLanguage(page, "en");
  await expect(page.locator(".art-subtitle")).toHaveText(
    "A private space for writing and reading novels",
  );
  await expect(page.locator(".art-nav")).toHaveAttribute(
    "aria-label",
    "Main navigation",
  );
  await expect(page.locator("#page")).toContainText(
    "English edition not yet published.",
  );
  for (const route of [
    "library",
    `directory/${ids.work}`,
    `reader/${ids.chapter}/${ids.section}`,
    "history",
    `studio/${ids.work}/${ids.section}`,
    "insights",
  ]) {
    await page.evaluate((value) => (location.hash = "#/" + value), route);
    await expect(page.locator("#shell")).toHaveAttribute(
      "data-view",
      route.split("/")[0],
    );
    await expect(page.locator("#route-status")).toBeHidden();
    expect(
      await page.locator("#page").evaluate((el) => {
        const copy = el.cloneNode(true);
        copy.querySelector("#language-switcher")?.remove();
        return copy.textContent;
      }),
    ).not.toMatch(/[\u3400-\u9fff]/);
    await expect(
      page.locator("[data-section],#draft-content,.author-footnotes"),
    ).toHaveCount(0);
  }
  expect(
    f.requests
      .slice(before)
      .some((r) =>
        /\/rest\/v1\/(sections|section_drafts|revisions)$/.test(r.path),
      ),
  ).toBe(false);
  expect(f.writes).toHaveLength(0);
  expect(f.tables.sections[0].content).toContain("合成测试文字");
  await switchLanguage(page, "zh");
  await expect(page.locator(".art-subtitle")).toHaveText(
    "私人小说创作与阅读空间",
  );
  await expect(page.locator("#page h2").first()).toHaveText("阅读反馈");
});

test("a failed language load restores the previous language without replacing its page", async ({
  page,
}) => {
  await fixture(page);
  await signIn(page);
  await page.route("**/rest/v1/profiles**", (route) =>
    route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({ message: "Synthetic profile failure" }),
    }),
  );
  await page.locator('#language-switcher [data-language="en"]').click();
  await expect(page.locator("#route-status")).toContainText(
    "Synthetic profile failure",
  );
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(page.locator(".art-subtitle")).toHaveText(
    "私人小说创作与阅读空间",
  );
  await expect(page.locator(".art-book")).toBeVisible();
  expect(
    await page.evaluate(() => localStorage.getItem("story-hub.language")),
  ).toBe("zh");
});

test("language switching preserves Chinese chapter position and creates no English reading progress", async ({
  page,
}) => {
  const f = await fixture(page, { role: "reader" });
  await signIn(page);
  await page.locator(".art-book").click();
  await page.getByRole("button", { name: "测试小节", exact: true }).click();
  await expect(page.locator(".reader-content h1")).toBeVisible();
  await page.evaluate(() => scrollTo(0, 1000));
  await page.waitForTimeout(1500);
  const route = page.url().split("#")[1];
  await switchLanguage(page, "en");
  await expect(page.locator(".english-empty")).toContainText(
    "English edition not yet published",
  );
  expect(page.url().split("#")[1]).toBe(route);
  const writes = f.writes.length;
  const position = structuredClone(f.tables.reading_progress);
  await page.evaluate(() => scrollTo(0, 500));
  await page.waitForTimeout(1400);
  expect(f.writes).toHaveLength(writes);
  expect(f.tables.reading_progress).toEqual(position);
  await switchLanguage(page, "zh");
  await expect(page.locator(`[data-section="${ids.section}"]`)).toBeVisible();
  expect(page.url().split("#")[1]).toBe(route);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(500);
});

test("a Chinese draft is saved before switching and a failed save keeps its editor", async ({
  page,
}) => {
  const f = await fixture(page);
  await signIn(page);
  await page.evaluate(
    (value) => (location.hash = `#/studio/${value}`),
    ids.work,
  );
  await page
    .locator("#draft-content")
    .fill(
      "合成的未保存中文稿。\n\n---\n\n保留全部标点。[^1]\n\n【脚注】\n[^1]: 合成脚注。",
    );
  let fail = true;
  await page.route("**/rest/v1/section_drafts**", async (route) => {
    if (fail && route.request().method() === "POST")
      return route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ message: "Synthetic save failure" }),
      });
    return route.fallback();
  });
  await page.locator('#language-switcher [data-language="en"]').click();
  await expect(page.locator("#toast")).toContainText("Synthetic save failure");
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(page.locator("#draft-content")).toHaveValue(
    /合成的未保存中文稿。/,
  );
  fail = false;
  await switchLanguage(page, "en");
  await expect(page.locator(".english-empty")).toBeVisible();
  await switchLanguage(page, "zh");
  await expect(page.locator("#draft-content")).toHaveValue(/合成脚注。/);
  expect(f.tables.sections[0].content).not.toContain("合成的未保存中文稿。");
});

test("English settings translate labels, errors and messages while preserving editable names", async ({
  page,
}) => {
  const f = await fixture(page);
  f.tables.profiles[0].display_name = "显示名称";
  await signIn(page);
  await switchLanguage(page, "en");
  await page.getByLabel("Account menu").click();
  await page
    .getByRole("button", { name: "Account settings", exact: true })
    .click();
  await expect(page.getByLabel("Display name", { exact: true })).toHaveValue(
    "显示名称",
  );
  expect(await page.locator("#page").innerText()).not.toMatch(
    /[\u3400-\u9fff]/,
  );
  await page
    .getByRole("button", { name: "Save reading preferences", exact: true })
    .click();
  await expect(page.locator("#toast")).toHaveText("Reading preferences saved");
  await page
    .getByLabel("Current password", { exact: true })
    .fill("fixture-password");
  await page.getByLabel("New password", { exact: true }).fill("first-password");
  await page
    .getByLabel("Confirm new password", { exact: true })
    .fill("second-password");
  await page
    .getByRole("button", { name: "Change password", exact: true })
    .click();
  await expect(page.locator("#password-message")).toHaveText(
    "The passwords do not match",
  );
  expect(f.tables.profiles[0].display_name).toBe("显示名称");
});

for (const [width, height] of [
  [1440, 1000],
  [390, 844],
  [820, 1180],
  [1180, 820],
]) {
  test(`language switch and English screens fit ${width}x${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await fixture(page, { role: "reader" });
    await page.goto("/");
    await switchLanguage(page, "en");
    await signInEnglish(page);
    await expect(
      page.getByRole("button", { name: "Home", exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const dir = new URL("../../../screenshots/", import.meta.url);
    await fs.mkdir(dir, { recursive: true });
    await page.screenshot({
      path: new URL(
        `english-home-${width}x${height}.png`,
        dir,
      ).pathname.replace(/^\/(\w:)/, "$1"),
    });
    await page.evaluate(
      (value) => (location.hash = `#/reader/${value}`),
      ids.chapter,
    );
    await expect(page.locator(".english-empty")).toBeVisible();
    const switcher = await page.locator("#language-switcher").boundingBox();
    expect(switcher.x).toBeGreaterThanOrEqual(0);
    expect(switcher.x + switcher.width).toBeLessThanOrEqual(width);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: new URL(
        `english-reader-${width}x${height}.png`,
        dir,
      ).pathname.replace(/^\/(\w:)/, "$1"),
    });
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator(".english-empty")).toBeVisible();
  });
}
