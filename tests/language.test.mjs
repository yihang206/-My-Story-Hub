import test from "node:test";
import assert from "node:assert/strict";
import { createLanguagePreference, uiText } from "../src/core/language.js";

test("language selection persists independently of account credentials and accepts only supported languages", () => {
  const values = new Map();
  const store = {
    getItem: (key) => values.get(key),
    setItem: (key, value) => values.set(key, value),
  };
  const first = createLanguagePreference(() => store);
  assert.equal(first.get(), "zh");
  first.set("en");
  assert.equal(createLanguagePreference(() => store).get(), "en");
  assert.deepEqual([...values], [["story-hub.language", "en"]]);
  assert.throws(() => first.set("other"));
  assert.equal(first.get(), "en");
});
test("denied language storage retains a working selection in memory", () => {
  const preference = createLanguagePreference(() => {
    throw Error("Storage denied");
  });
  preference.set("en");
  assert.equal(preference.get(), "en");
  preference.set("zh");
  assert.equal(preference.get(), "zh");
});
test("UI messages localize errors while preserving user identifiers and unknown content", () => {
  assert.equal(uiText("  个人设置 ", "en"), "  Account settings ");
  assert.equal(
    uiText("登录失败：账号验证失败", "en"),
    "Sign-in failed: Account verification failed",
  );
  assert.equal(
    uiText("reader@example.invalid · 受邀读者", "en"),
    "reader@example.invalid · Invited reader",
  );
  assert.equal(
    uiText("停用 合成读者 的账号？", "en"),
    "Disable the account for 合成读者?",
  );
  assert.equal(uiText("合成的小说正文", "en"), "合成的小说正文");
  assert.equal(uiText("个人设置", "zh"), "个人设置");
});
