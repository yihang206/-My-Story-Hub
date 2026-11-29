export function wordCountLabel(value) {
  return value === null
    ? "字数暂时无法加载"
    : `已发布 ${Number(value || 0).toLocaleString("zh-CN")} 字`;
}

export function mountBookWordCounts(ctx, el) {
  const elements = [...el.querySelectorAll("[data-work-word-count]")];
  if (!elements.length) return () => {};
  let disposed = false,
    pending = false;
  const refresh = async () => {
    if (disposed || pending || document.hidden) return;
    pending = true;
    try {
      const rows = await ctx.data.publishedWordCounts();
      const totals = new Map(
        rows.map((r) => [r.work_id, Number(r.total_words)]),
      );
      if (!disposed)
        for (const element of elements)
          if (element.isConnected)
            element.textContent = wordCountLabel(
              totals.get(element.dataset.workWordCount) || 0,
            );
    } catch {
      /* Retain the last confirmed count on a transient refresh failure. */
    } finally {
      pending = false;
    }
  };
  window.addEventListener("focus", refresh);
  document.addEventListener("visibilitychange", refresh);
  const timer = setInterval(refresh, 30000);
  return () => {
    disposed = true;
    clearInterval(timer);
    window.removeEventListener("focus", refresh);
    document.removeEventListener("visibilitychange", refresh);
  };
}
