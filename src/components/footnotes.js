export function closeFootnotes() {
  document.querySelectorAll("[data-footnote-dialog]").forEach((dialog) => {
    if (dialog.open) dialog.close();
    dialog.remove();
  });
}

export function mountFootnotes() {
  document.addEventListener("click", (event) => {
    const back = event.target.closest?.("[data-footnote-return]");
    if (back) {
      const target = document.getElementById(back.dataset.footnoteReturn);
      target?.scrollIntoView({ block: "center" });
      target?.focus({ preventScroll: true });
      return;
    }
    const trigger = event.target.closest?.("[data-footnote-open]");
    if (!trigger) return;
    const note = document.getElementById(trigger.dataset.footnoteOpen);
    if (!note) return;
    closeFootnotes();
    const dialog = document.createElement("dialog");
    dialog.className = "footnote-dialog";
    dialog.dataset.footnoteDialog = "";
    dialog.setAttribute("aria-labelledby", "footnote-dialog-title");
    const close = document.createElement("button");
    close.type = "button";
    close.className = "footnote-dialog-close";
    close.textContent = "关闭注释";
    close.onclick = () => dialog.close();
    const title = document.createElement("h2");
    title.id = "footnote-dialog-title";
    title.textContent = "注释 " + note.dataset.footnoteLabel;
    dialog.append(
      close,
      title,
      note.querySelector(".footnote-body").cloneNode(true),
    );
    dialog.addEventListener(
      "close",
      () => {
        trigger.setAttribute("aria-expanded", "false");
        dialog.remove();
        if (trigger.isConnected) trigger.focus({ preventScroll: true });
      },
      { once: true },
    );
    document.body.append(dialog);
    trigger.setAttribute("aria-expanded", "true");
    dialog.showModal();
  });
}
