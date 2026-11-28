import { escapeHtml as e, date, uid } from "../core/utils.js";
import { chapterLabel, isPrologue } from "../core/story-structure.js";

export function recentRows(rows) {
  if (rows === null)
    return '<li class="art-empty">更新列表暂时无法加载 <button type="button" data-recent-retry>重试</button></li>';
  if (!rows.length) return '<li class="art-empty">故事尚未开始。</li>';
  return rows
    .map((s, i) => {
      const chapter = s.chapters;
      const title = s.title || chapter.title;
      const context = [
        `《${chapter.volumes.works.title}》`,
        isPrologue(chapter.volumes) ? "" : chapterLabel(chapter),
      ]
        .filter(Boolean)
        .join(" ");
      return `<li><button class="art-update" data-route="reader/${uid(s.chapter_id)}/${uid(s.id)}"><span class="art-update-number">${String(i + 1).padStart(2, "0")}</span><span class="art-update-title" title="${e(context)} · ${e(title)}"><strong class="recent-section-title">${e(title)}</strong><small class="recent-section-context">${e(context)}</small></span><time class="art-update-date" datetime="${e(s.updated_at)}">${date(s.updated_at)}</time></button></li>`;
    })
    .join("");
}

export function mountRecentUpdates(ctx, el) {
  const list = el.querySelector("[data-recent-updates]");
  let disposed = false,
    pending = false;
  const refresh = async () => {
    if (disposed || pending || document.hidden) return;
    pending = true;
    try {
      const rows = await ctx.data.recent();
      if (!disposed && list.isConnected) {
        list.innerHTML = recentRows(rows);
        list.removeAttribute("title");
      }
    } catch {
      if (!disposed && list.isConnected)
        list.title = "暂时无法刷新，将自动重试";
    } finally {
      pending = false;
    }
  };
  const retry = (event) => {
    if (event.target.closest?.("[data-recent-retry]")) void refresh();
  };
  list.addEventListener("click", retry);
  window.addEventListener("focus", refresh);
  document.addEventListener("visibilitychange", refresh);
  const timer = setInterval(refresh, 30000);
  return () => {
    disposed = true;
    clearInterval(timer);
    list.removeEventListener("click", retry);
    window.removeEventListener("focus", refresh);
    document.removeEventListener("visibilitychange", refresh);
  };
}
