const STORAGE_KEY = "story-hub.language";

export function createLanguagePreference(storageProvider) {
  let language = "zh";
  try {
    if (storageProvider()?.getItem(STORAGE_KEY) === "en") language = "en";
  } catch {
    /* A blocked browser store must not prevent reading. */
  }
  return {
    get: () => language,
    set(value) {
      if (value !== "zh" && value !== "en") throw Error("Unsupported language");
      language = value;
      try {
        storageProvider()?.setItem(STORAGE_KEY, value);
      } catch {
        /* Keep the choice for this tab. */
      }
    },
  };
}

const preference = createLanguagePreference(() => globalThis.localStorage);
export const getLanguage = preference.get;
export const setLanguage = preference.set;

const messages = {
  私人创作与阅读空间: "A private space for writing and reading",
  私人小说创作与阅读空间: "A private space for writing and reading novels",
  "故事 · 创作 · 阅读": "STORIES · WRITING · READING",
  "让故事，以另一种方式延续。": "Let stories continue in another form.",
  邮箱: "Email",
  密码: "Password",
  请输入受邀邮箱: "Enter your invited email address",
  请输入密码: "Enter your password",
  记住账号: "Remember email",
  自动登录: "Stay signed in",
  "自动登录适合自己的设备；不会保存你的密码。":
    "Use this on your own device. Your password is never saved.",
  打开藏书馆: "Open library",
  "仅向受邀好友开放 · 不提供公开注册":
    "By invitation only · No public registration",
  "正在验证账号……": "Verifying your account…",
  "正在展开书卷与私人素材……": "Opening your library…",
  "正在展开故事……": "Loading…",
  "正在恢复登录……": "Restoring your session…",
  "正在打开藏书馆……": "Opening your library…",
  主导航: "Main navigation",
  首页: "Home",
  作品: "Books",
  阅读反馈: "Reader insights",
  阅读记录: "Reading history",
  个人菜单: "Account menu",
  创作管理: "Writer Studio",
  读者视角预览: "Reader preview",
  我的阅读记录: "My reading history",
  个人设置: "Account settings",
  退出登录: "Sign out",
  "读者视角预览 · 只读 · 所有已发布作品":
    "Reader preview · Read only · Published books",
  退出预览: "Exit preview",
  关闭: "Close",
  关闭对话框: "Close dialog",
  保存: "Save",
  重试: "Retry",
  返回书架: "Back to bookshelf",
  返回目录: "Back to contents",
  阅读设置: "Reading settings",
  章节目录: "Contents",
  创作者: "Author",
  受邀读者: "Invited reader",
  显示名称: "Display name",
  保存名称: "Save name",
  阅读偏好: "Reading preferences",
  正文字体: "Reading font",
  "宋体 / 衬线": "Serif",
  "黑体 / 无衬线": "Sans serif",
  字号: "Font size",
  行距: "Line spacing",
  正文宽度: "Reading width",
  阅读主题: "Reading theme",
  浅色纸张: "Light paper",
  暖色纸张: "Warm paper",
  深色夜读: "Dark mode",
  保存阅读偏好: "Save reading preferences",
  阅读偏好已保存: "Reading preferences saved",
  登录偏好: "Sign-in preferences",
  保存登录偏好: "Save sign-in preferences",
  登录偏好已保存: "Sign-in preferences saved",
  "仅对当前浏览器生效；自动登录使用登录会话，不保存密码。":
    "These settings apply to this browser. Staying signed in uses a session, never a saved password.",
  "修改初始密码 / 登录密码": "Change password",
  当前密码: "Current password",
  新密码: "New password",
  确认新密码: "Confirm new password",
  修改密码: "Change password",
  "新密码至少 8 位。修改成功后，请使用新密码重新登录。":
    "Use at least 8 characters. After changing your password, sign in again with the new one.",
  "阅读进度与估算阅读时长仅用于继续阅读及作者的私人反馈，不公开展示。":
    "Reading progress and estimated reading time are used for resuming and private author feedback. They are not public.",
  显示名称不能为空: "Enter a display name",
  名称已更新: "Display name updated",
  两次密码不一致: "The passwords do not match",
  "新密码至少需要 8 位": "Use at least 8 characters for your new password",
  新密码不能与当前密码相同: "Choose a password different from your current one",
  账号验证失败: "Account verification failed",
  "密码已修改，请使用新密码重新登录。":
    "Password changed. Please sign in with your new password.",
  受邀读者管理: "Manage invited readers",
  "新账号由 Supabase Authentication 安全创建；此处只维护读者档案及作品授权。":
    "New accounts are created securely through Supabase Authentication. Manage reader profiles and book access here.",
  关联已邀请账号: "Link an invited account",
  有效: "Active",
  已停用: "Disabled",
  停用此账号: "Disable account",
  恢复此账号: "Enable account",
  已授权: "Access granted",
  未授权: "No access",
  撤销阅读权限: "Revoke access",
  授予阅读权限: "Grant access",
  "尚无受邀读者。": "No invited readers yet.",
  "已在 Authentication 中创建的账号 UID":
    "UID of the account already created in Authentication",
  "UID 格式无效": "Invalid UID format",
  读者显示名称: "Reader display name",
  读者档案已关联: "Reader profile linked",
  "撤销这部作品的阅读权限？": "Revoke access to this book?",
  "授予这部作品的阅读权限？": "Grant access to this book?",
  仅创作者可执行此操作: "Only the author can perform this action",
  仅创作者可预览: "Only the author can open reader preview",
  "该账号尚未获得藏书馆访问权限，或已停用":
    "This account has not been granted access or has been disabled",
  页面地址无效: "Invalid page address",
  没有找到这一页: "Page not found",
  页面暂时无法加载: "This page could not be loaded",
  "操作失败，请重试": "The action failed. Please try again.",
  会话已结束: "Your session has ended",
  素材路径无效: "Invalid artwork path",
  "封面必须来自私人 story-art 素材库":
    "The cover must come from the private artwork library",
  暂无记录: "No records yet",
  阅读位置暂时无法加载: "Your reading position could not be loaded",
};

export function uiText(value, language = getLanguage()) {
  const text = String(value ?? "");
  if (language !== "en") return text;
  const trimmed = text.trim();
  let translated = messages[trimmed];
  if (translated === undefined) {
    let match;
    if (
      (match = /^(.*?) · (创作者|受邀读者|有效|已停用|已授权|未授权)$/.exec(
        trimmed,
      ))
    )
      translated = `${match[1]} · ${messages[match[2]]}`;
    else if ((match = /^(登录失败|无法恢复会话|同步失败)：(.*)$/.exec(trimmed)))
      translated = `${{ 登录失败: "Sign-in failed", 无法恢复会话: "Could not restore your session", 同步失败: "Sync failed" }[match[1]]}: ${uiText(match[2], "en")}`;
    else if ((match = /^无法打开藏书馆：(.*)。请重试登录。$/.exec(trimmed)))
      translated = `Could not open your library: ${uiText(match[1], "en")}. Please sign in again.`;
    else if ((match = /^(停用|恢复) (.+) 的账号？$/.exec(trimmed)))
      translated = `${match[1] === "停用" ? "Disable" : "Enable"} the account for ${match[2]}?`;
    else if ((match = /^(\d+) 分钟$/.exec(trimmed)))
      translated = `${match[1]} min`;
  }
  if (translated === undefined) return text;
  return text.replace(trimmed, translated);
}

// Only UI markup is passed here; editable values and marked user text are never translated.
export function localizeMarkup(html) {
  if (getLanguage() !== "en") return html;
  const template = document.createElement("template");
  template.innerHTML = html;
  const walker = document.createTreeWalker(
    template.content,
    NodeFilter.SHOW_TEXT,
  );
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.parentElement?.closest("textarea,script,style,[data-user-text]"))
      continue;
    node.textContent = uiText(node.textContent);
  }
  for (const element of template.content.querySelectorAll("*")) {
    if (element.closest("[data-user-text]")) continue;
    for (const attribute of ["placeholder", "aria-label", "title"])
      if (element.hasAttribute(attribute))
        element.setAttribute(
          attribute,
          uiText(element.getAttribute(attribute)),
        );
  }
  return template.innerHTML;
}

export function mountLanguageSwitcher() {
  document.documentElement.lang = getLanguage() === "en" ? "en" : "zh-CN";
  document.body.dataset.language = getLanguage();
  document.title =
    getLanguage() === "en" ? "My Story Hub" : "My Story Hub · 如我所书";
  const close = document.querySelector("#dialog-close");
  if (close) {
    close.textContent = uiText("关闭");
    close.setAttribute("aria-label", uiText("关闭对话框"));
  }
  document.querySelector("#language-switcher")?.remove();
  const control = document.createElement("div");
  control.id = "language-switcher";
  control.className = "language-switcher";
  control.setAttribute("role", "group");
  control.setAttribute(
    "aria-label",
    getLanguage() === "en" ? "Language" : "语言",
  );
  control.innerHTML = `<button type="button" data-language="zh" lang="zh-CN" aria-label="中文" aria-pressed="${getLanguage() === "zh"}">中文</button><span aria-hidden="true">|</span><button type="button" data-language="en" lang="en" aria-label="English" aria-pressed="${getLanguage() === "en"}">EN</button>`;
  const toolbar = document.querySelector(".reader-toolbar");
  const header = document.querySelector("#shell > .art-top");
  if (toolbar) {
    control.classList.add("in-toolbar");
    toolbar.prepend(control);
  } else if (header) {
    control.classList.add("in-header");
    header.prepend(control);
  } else document.body.prepend(control);
}
