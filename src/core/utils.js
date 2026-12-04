import { getLanguage, uiText } from "./language.js";
import { parseFootnotes } from "./footnotes.js";

export const escapeHtml = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export const check = (r) => {
  if (r.error) throw r.error;
  return r.data;
};
export const date = (v) =>
  v
    ? new Date(v).toLocaleDateString(
        getLanguage() === "en" ? "en-GB" : "zh-CN",
        { timeZone: "Asia/Shanghai" },
      )
    : uiText("暂无记录");
export const duration = (s) =>
  uiText(`${Math.floor((Number(s) || 0) / 60)} 分钟`);
export const uid = (v) => encodeURIComponent(v);
export function textMarkup(s, namespace = "text") {
  const { body, definitions } = parseFootnotes(s);
  const prefix = "fn-" + encodeURIComponent(namespace);
  const references = new Map();
  const inline = (text) =>
    escapeHtml(text).replace(/\[\^([\w-]+)\]/g, (raw, label) => {
      if (!definitions.has(label)) return raw;
      const count = (references.get(label) || 0) + 1;
      references.set(label, count);
      const target = `${prefix}-${label}`;
      return `<sup class="footnote-marker"><button type="button" class="footnote-reference" id="${target}-ref-${count}" data-footnote-open="${target}" aria-label="查看脚注 ${label}" aria-haspopup="dialog" aria-expanded="false">${label}</button></sup>`;
    });
  const prose = body
    .split(/\n\s*\n|\n/)
    .filter(Boolean)
    .map((p) =>
      /^(?:-{3,}|—{3,}|─{3,}|\*\s*\*\s*\*)$/.test(p.trim())
        ? '<hr class="scene-break" aria-label="情节分隔">'
        : `<p>${inline(p)}</p>`,
    )
    .join("");
  const notes = [...definitions]
    .map(([label, text]) => {
      const id = `${prefix}-${label}`;
      const content = text
        .split(/\n\s*\n|\n/)
        .filter(Boolean)
        .map((line) => `<p class="footnote-text">${escapeHtml(line)}</p>`)
        .join("");
      return `<li id="${id}" data-footnote-label="${label}"><span class="footnote-number">[${label}]</span><div class="footnote-body">${content}</div>${references.has(label) ? `<button type="button" class="footnote-return" data-footnote-return="${id}-ref-1" aria-label="返回脚注 ${label} 的引用位置">返回正文</button>` : ""}</li>`;
    })
    .join("");
  return (
    prose +
    (notes
      ? `<aside class="author-footnotes" aria-label="作者脚注"><h3>注释</h3><ol>${notes}</ol></aside>`
      : "")
  );
}
export function showToast(message) {
  const el = document.querySelector("#toast");
  el.textContent = uiText(message);
  el.hidden = false;
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => (el.hidden = true), 5000);
}
export const defaults = () => ({
  font_family: "serif",
  font_size: 20,
  line_height: 1.9,
  reading_width: 760,
  theme: "paper",
});
export function normalizePreferences(p = {}) {
  return {
    font_family: p.font_family === "sans" ? "sans" : "serif",
    font_size: Math.max(16, Math.min(32, Number(p.font_size) || 20)),
    line_height: Math.max(1.4, Math.min(2.6, Number(p.line_height) || 1.9)),
    reading_width: Math.max(
      480,
      Math.min(1000, Number(p.reading_width) || 760),
    ),
    theme: ["paper", "warm", "dark"].includes(p.theme) ? p.theme : "paper",
  };
}
