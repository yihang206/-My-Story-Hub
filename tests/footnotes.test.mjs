import test from "node:test";
import assert from "node:assert/strict";
import { parseFootnotes } from "../src/core/footnotes.js";
import { textMarkup } from "../src/core/utils.js";

test("footnote definitions and their heading are separated from narrative without changing source", () => {
  const source =
    "原句中的术语[^1]。\n\n下一段。\n\n【脚注】\n\n[^1]: 合成设定说明。\n";
  const parsed = parseFootnotes(source);
  assert.equal(parsed.definitions.get("1"), "合成设定说明。");
  assert.equal(parsed.body.trimEnd(), "原句中的术语[^1]。\n\n下一段。");
  assert.match(source, /【脚注】/);
  const html = textMarkup(source, "section-a");
  assert.match(html, /data-footnote-open="fn-section-a-1"/);
  assert.match(html, /class="author-footnotes"/);
  assert.doesNotMatch(html, /【脚注】|\[\^1\]/);
});

test("repeated references and different sections have distinct destinations", () => {
  const source = "术语[^1]，再次引用[^1]。\n[^1]: 合成解释";
  const html = textMarkup(source, "a");
  assert.match(html, /id="fn-a-1-ref-1"/);
  assert.match(html, /id="fn-a-1-ref-2"/);
  assert.match(textMarkup(source, "b"), /id="fn-b-1-ref-1"/);
  assert.equal((html.match(/data-footnote-label="1"/g) || []).length, 1);
});

test("body and footnotes remain escaped, including malicious namespace text", () => {
  const html = textMarkup(
    "<img src=x onerror=alert(1)>[^safe]\n[^safe]: <script>alert(1)</script>",
    '\"><img src=x>',
  );
  assert.doesNotMatch(html, /<script|<img/);
  assert.match(html, /&lt;script&gt;/);
});

test("missing definitions and ordinary footnote words remain visible", () => {
  assert.equal(
    textMarkup("正文[^missing]。\n【脚注】"),
    "<p>正文[^missing]。</p><p>【脚注】</p>",
  );
});

test("indented multi-paragraph notes and scene separators coexist", () => {
  const source =
    "正文[^1]。\n\n***\n\n后文。\n\n[^1]: 第一段。\n\n    第二段。\n[^2]: 第二条。";
  assert.equal(
    parseFootnotes(source).definitions.get("1"),
    "第一段。\n\n第二段。",
  );
  const html = textMarkup(source);
  assert.equal((html.match(/class="scene-break"/g) || []).length, 1);
  assert.equal((html.match(/class="footnote-text"/g) || []).length, 3);
});
