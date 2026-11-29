/*!
 * Roam Research Theme & Optimizations — Roam Depot extension entry
 * Copyright (c) 2026 Axiom
 * Licensed under the MIT License
 *
 * extension.css 承载全部样式（含原 roam/js「Tag Display Tweak」的 CSS 规则）。
 * 本文件只保留必须由 JS 驱动的功能：
 *   1. 主题切换（自动 / 日间 / 夜间 + 顶栏按钮 + Excalidraw 同步）
 *   2. 数学输入快捷（￥￥ → $$$$；$$...$$ 内回车跳出闭合符）
 *   3. 标签 # 前缀运行时兜底（CSS 覆盖不到的渲染形态）
 *
 * 生命周期：onload 建立全部实例并返回 cleanup 函数；Roam 在卸载前调用该函数
 * （禁用、卸载、更新、reload 均会触发），随后调用 onunload。
 * 定时器、监听器、观察器、注入节点都在 cleanup 中撤销，支持开发模式反复 reload。
 */

const THEME_CLASS = "rm-dark-theme";
const THEME_STORAGE_KEY = "roam-theme-mode";
const THEME_CYCLE = ["auto", "light", "dark"];
const THEME_BUTTON_ID = "roam-theme-toggle-btn";

/** DOM 就绪后执行；返回取消函数，供 cleanup 撤销尚未触发的回调。 */
function whenDomReady(fn) {
  if (document.readyState !== "loading") {
    fn();
    return function cancel() {};
  }
  function onReady() {
    document.removeEventListener("DOMContentLoaded", onReady);
    fn();
  }
  document.addEventListener("DOMContentLoaded", onReady);
  return function cancel() {
    document.removeEventListener("DOMContentLoaded", onReady);
  };
}

/* ========================================================= */
/* 1. 主题切换：三档「自动 / 日间 / 夜间」+ 顶栏按钮          */
/* ========================================================= */

function createThemeToggle() {
  let lastThemeIsDark = null;
  let excalidrawRootObservers = [];
  let retryTimer = null;
  let watchTimer = null;
  let mediaQuery = null;
  let mediaListener = null;
  let bodyObserver = null;
  let fullscreenListener = null;
  let cancelReady = null;

  function getSystemDark() {
    try {
      return window.matchMedia("(prefers-color-scheme: dark)").matches;
    } catch (_) {
      return false;
    }
  }

  function setThemeClass(dark) {
    if (!document.body) return;
    if (dark) {
      document.body.classList.add(THEME_CLASS);
      document.documentElement.classList.add(THEME_CLASS);
    } else {
      document.body.classList.remove(THEME_CLASS);
      document.documentElement.classList.remove(THEME_CLASS);
    }
    lastThemeIsDark = !!dark;
    syncExcalidrawTheme(dark);
  }

  function syncExcalidrawTheme(dark) {
    const excalidrawRoots = document.querySelectorAll(".excalidraw");
    for (let i = 0; i < excalidrawRoots.length; i++) {
      excalidrawRoots[i].classList.toggle("theme--dark", !!dark);
      excalidrawRoots[i].classList.toggle("theme--light", !dark);
    }
  }

  function getStoredThemeMode() {
    try {
      const m = localStorage.getItem(THEME_STORAGE_KEY);
      return THEME_CYCLE.indexOf(m) >= 0 ? m : "auto";
    } catch (_) {
      return "auto";
    }
  }

  function setStoredThemeMode(mode) {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch (_) {}
  }

  /** 最终是否夜间：手动档优先，auto 档看系统 */
  function getEffectiveDark() {
    const mode = getStoredThemeMode();
    if (mode === "dark") return true;
    if (mode === "light") return false;
    return getSystemDark();
  }

  /** 图标沿用旧版 Theme-Toggle：自动=repeat / 日间=flash / 夜间=moon */
  function themeIconName(mode) {
    if (mode === "light") return "flash";
    if (mode === "dark") return "moon";
    return "repeat";
  }

  function updateThemeButtonIcon() {
    const btn = document.getElementById(THEME_BUTTON_ID);
    if (!btn) return;
    const mode = getStoredThemeMode();
    const icon = btn.querySelector(".bp3-icon");
    if (icon) icon.className = "bp3-icon bp3-icon-" + themeIconName(mode);
    const titles = {
      auto: "跟随系统 (当前" + (getSystemDark() ? "夜间" : "日间") + ")",
      light: "日间模式",
      dark: "夜间模式",
    };
    btn.setAttribute("title", (titles[mode] || titles.auto) + " · 点击切换");
  }

  /** 按钮结构与旧版 Theme-Toggle.js 一致：插在 .rm-topbar 最后一个元素之后 */
  function createThemeButton() {
    if (document.getElementById(THEME_BUTTON_ID)) return true;
    const topbars = document.getElementsByClassName("rm-topbar");
    if (!topbars || !topbars[0]) return false;

    const btn = document.createElement("span");
    btn.id = THEME_BUTTON_ID;
    btn.className = "bp3-button bp3-minimal bp3-small";
    btn.tabIndex = 0;
    btn.setAttribute("aria-label", "切换主题 (自动/日间/夜间)");

    const icon = document.createElement("span");
    icon.className = "bp3-icon bp3-icon-" + themeIconName(getStoredThemeMode());
    btn.appendChild(icon);

    btn.addEventListener("click", function () {
      const mode = getStoredThemeMode();
      setStoredThemeMode(THEME_CYCLE[(THEME_CYCLE.indexOf(mode) + 1) % THEME_CYCLE.length]);
      applyEffectiveTheme();
    });

    const lastChild = topbars[0].lastElementChild;
    if (lastChild) {
      lastChild.insertAdjacentElement("afterend", btn);
    } else {
      topbars[0].appendChild(btn);
    }
    updateThemeButtonIcon();
    return true;
  }

  /** 顶栏可能晚于脚本渲染：起步重试（最多 50×200ms，与旧版一致） */
  function ensureThemeButton() {
    if (createThemeButton()) return;
    let attempts = 0;
    retryTimer = setInterval(function () {
      attempts++;
      if (createThemeButton() || attempts >= 50) {
        clearInterval(retryTimer);
        retryTimer = null;
      }
    }, 200);
  }

  /** 顶栏被 Roam 重渲染后补回按钮：每 2s 仅一次 id 查询，无 DOM 遍历，不影响输入 */
  function watchThemeButton() {
    watchTimer = setInterval(function () {
      if (!document.getElementById(THEME_BUTTON_ID)) createThemeButton();
    }, 2000);
  }

  function applyEffectiveTheme() {
    setThemeClass(getEffectiveDark());
    updateThemeButtonIcon();
  }

  function setupSystemListener() {
    try {
      mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
      mediaListener = function () {
        // 仅 auto 档跟随系统；手动档保持用户选择
        if (getStoredThemeMode() === "auto") applyEffectiveTheme();
      };
      if (mediaQuery.addEventListener) {
        mediaQuery.addEventListener("change", mediaListener);
      } else if (mediaQuery.addListener) {
        mediaQuery.addListener(mediaListener);
      }
    } catch (_) {}
  }

  function setupExcalidrawThemeSync() {
    function disconnectExcalidrawRootObservers() {
      for (let i = 0; i < excalidrawRootObservers.length; i++) {
        excalidrawRootObservers[i].disconnect();
      }
      excalidrawRootObservers = [];
    }

    function observeExcalidrawRoots() {
      disconnectExcalidrawRootObservers();
      const roots = document.querySelectorAll(".excalidraw");
      for (let i = 0; i < roots.length; i++) {
        (function (root) {
          const rootObserver = new MutationObserver(function (mutations) {
            for (let j = 0; j < mutations.length; j++) {
              const mutation = mutations[j];
              if (mutation.type === "attributes" && mutation.attributeName === "class") {
                syncExcalidrawTheme(document.body.classList.contains(THEME_CLASS));
                break;
              }
            }
          });
          rootObserver.observe(root, {
            attributes: true,
            attributeFilter: ["class"],
          });
          excalidrawRootObservers.push(rootObserver);
        })(roots[i]);
      }
    }

    bodyObserver = new MutationObserver(function (mutations) {
      for (let i = 0; i < mutations.length; i++) {
        const mutation = mutations[i];
        if (
          mutation.type === "attributes" &&
          mutation.target === document.body &&
          mutation.attributeName === "class"
        ) {
          const isDark = document.body.classList.contains(THEME_CLASS);
          if (isDark !== lastThemeIsDark) {
            lastThemeIsDark = isDark;
            syncExcalidrawTheme(isDark);
          }
          break;
        }
        if (mutation.type === "childList" && mutation.addedNodes.length) {
          observeExcalidrawRoots();
          syncExcalidrawTheme(document.body.classList.contains(THEME_CLASS));
        }
      }
    });

    bodyObserver.observe(document.body, {
      attributes: true,
      attributeFilter: ["class"],
      childList: true,
      subtree: true,
    });

    fullscreenListener = function () {
      const isDark = document.body.classList.contains(THEME_CLASS);
      lastThemeIsDark = isDark;
      syncExcalidrawTheme(isDark);
      observeExcalidrawRoots();
    };
    document.addEventListener("fullscreenchange", fullscreenListener);

    lastThemeIsDark = document.body.classList.contains(THEME_CLASS);
    syncExcalidrawTheme(lastThemeIsDark);
    observeExcalidrawRoots();
  }

  function start() {
    applyEffectiveTheme();
    setupSystemListener();
    setupExcalidrawThemeSync();
    ensureThemeButton();
    watchThemeButton();
  }

  cancelReady = whenDomReady(start);

  return function cleanupThemeToggle() {
    if (cancelReady) cancelReady();
    if (retryTimer) {
      clearInterval(retryTimer);
      retryTimer = null;
    }
    if (watchTimer) {
      clearInterval(watchTimer);
      watchTimer = null;
    }
    if (mediaQuery && mediaListener) {
      if (mediaQuery.removeEventListener) {
        mediaQuery.removeEventListener("change", mediaListener);
      } else if (mediaQuery.removeListener) {
        mediaQuery.removeListener(mediaListener);
      }
    }
    if (fullscreenListener) {
      document.removeEventListener("fullscreenchange", fullscreenListener);
      fullscreenListener = null;
    }
    if (bodyObserver) {
      bodyObserver.disconnect();
      bodyObserver = null;
    }
    for (let i = 0; i < excalidrawRootObservers.length; i++) {
      excalidrawRootObservers[i].disconnect();
    }
    excalidrawRootObservers = [];

    const btn = document.getElementById(THEME_BUTTON_ID);
    if (btn) btn.remove();

    // 卸载后回到 Roam 原生主题，避免残留暗色（CSS 已随技能卸载撤除）
    if (document.body) document.body.classList.remove(THEME_CLASS);
    document.documentElement.classList.remove(THEME_CLASS);
    lastThemeIsDark = null;
  };
}

/* ========================================================= */
/* 2. 数学输入快捷                                             */
/* ========================================================= */

function createMathInputShortcuts() {
  const TRIGGER = "￥￥";
  const REPLACEMENT = "$$$$";
  const DELIMITER = "$$";
  const CURSOR_MIDDLE_OFFSET = 2;
  let guard = false;

  function isRoamBlockTextarea(el) {
    if (!(el instanceof HTMLTextAreaElement)) return false;
    if (el.id && el.id.indexOf("block-input-") === 0) return true;
    return !!(el.closest && el.closest(".rm-block__input"));
  }

  function placeCursor(ta, pos) {
    try {
      ta.setSelectionRange(pos, pos);
    } catch (_) {}
  }

  function countOccurrences(text, needle) {
    let count = 0;
    let idx = 0;
    while ((idx = text.indexOf(needle, idx)) !== -1) {
      count++;
      idx += needle.length;
    }
    return count;
  }

  function attemptReplace(ta) {
    if (guard) return;
    if (!ta || !isRoamBlockTextarea(ta)) return;

    const cursor = ta.selectionStart;
    if (cursor == null || cursor < TRIGGER.length) return;

    const before = ta.value.slice(0, cursor);
    if (!before.endsWith(TRIGGER)) return;

    const triggerStart = cursor - TRIGGER.length;
    const middlePos = triggerStart + CURSOR_MIDDLE_OFFSET;

    guard = true;
    try {
      ta.setSelectionRange(triggerStart, cursor);
      let ok = false;
      try {
        ok = document.execCommand("insertText", false, REPLACEMENT);
      } catch (_) {}

      if (!ok) {
        const setter = Object.getOwnPropertyDescriptor(
          window.HTMLTextAreaElement.prototype,
          "value"
        ).set;
        const after = ta.value.slice(cursor);
        const stripped = ta.value.slice(0, triggerStart);
        setter.call(ta, stripped + REPLACEMENT + after);
        ta.dispatchEvent(new Event("input", { bubbles: true }));
      }
    } finally {
      guard = false;
    }

    placeCursor(ta, middlePos);
    requestAnimationFrame(function () {
      placeCursor(ta, middlePos);
    });
  }

  function handleInput(e) {
    if (e.isComposing) return;
    attemptReplace(e.target);
  }

  function handleCompositionEnd(e) {
    const ta = e.target;
    setTimeout(function () {
      attemptReplace(ta);
    }, 0);
  }

  function handleKeydown(e) {
    if (e.key !== "Enter") return;
    if (e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.isComposing) return;

    const ta = e.target;
    if (!isRoamBlockTextarea(ta)) return;

    const cursor = ta.selectionStart;
    if (cursor == null || cursor !== ta.selectionEnd) return;

    const before = ta.value.slice(0, cursor);
    const after = ta.value.slice(cursor);

    // 光标前 $$ 出现次数为奇数 → 处于一对未闭合的 $$...$$ 内部
    if (countOccurrences(before, DELIMITER) % 2 !== 1) return;

    const closeIdx = after.indexOf(DELIMITER);
    if (closeIdx === -1) return;

    e.preventDefault();
    e.stopImmediatePropagation();

    const targetPos = cursor + closeIdx + DELIMITER.length;
    placeCursor(ta, targetPos);
    requestAnimationFrame(function () {
      placeCursor(ta, targetPos);
    });
  }

  document.addEventListener("input", handleInput, true);
  document.addEventListener("compositionend", handleCompositionEnd, true);
  document.addEventListener("keydown", handleKeydown, true);

  return function cleanupMathInputShortcuts() {
    document.removeEventListener("input", handleInput, true);
    document.removeEventListener("compositionend", handleCompositionEnd, true);
    document.removeEventListener("keydown", handleKeydown, true);
  };
}

/* ========================================================= */
/* 3. 标签 # 前缀运行时兜底（仅改展示，不改 data-tag）        */
/* ========================================================= */

function createTagHashFallback() {
  const MARK = "data-hide-tag-hash-applied";
  let observer = null;
  let cancelReady = null;

  function processTagNode(tagEl) {
    if (!tagEl || tagEl.nodeType !== 1) return;
    if (tagEl.getAttribute(MARK) === "1") return;

    const walker = document.createTreeWalker(tagEl, NodeFilter.SHOW_TEXT, null);
    let textNode = walker.nextNode();
    while (textNode) {
      const txt = textNode.nodeValue || "";
      const idx = txt.indexOf("#");
      if (idx !== -1) {
        const left = txt.slice(0, idx);
        // 只处理前缀 #（允许前面是空白）
        if (left.trim() === "") {
          textNode.nodeValue = left + txt.slice(idx + 1);
          tagEl.setAttribute(MARK, "1");
          return;
        }
      }
      textNode = walker.nextNode();
    }
  }

  function processAll(root) {
    const scope = root && root.querySelectorAll ? root : document;
    const tags = scope.querySelectorAll(
      ".roam-app span.rm-page-ref--tag, .roam-app span.rm-page-ref[data-tag]"
    );
    for (let i = 0; i < tags.length; i++) processTagNode(tags[i]);
  }

  function start() {
    processAll(document);
    observer = new MutationObserver(function (mutations) {
      for (let i = 0; i < mutations.length; i++) {
        const m = mutations[i];
        if (m.type === "childList") {
          for (let j = 0; j < m.addedNodes.length; j++) {
            const n = m.addedNodes[j];
            if (n && n.nodeType === 1) processAll(n);
          }
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  cancelReady = whenDomReady(start);

  return function cleanupTagHashFallback() {
    if (cancelReady) cancelReady();
    if (observer) {
      observer.disconnect();
      observer = null;
    }
    // 已改写的文本不主动还原：Roam 重渲染该块时会按原始内容重新输出；
    // 强行恢复需维护「节点 → 原文」映射，成本高于收益。
  };
}

/* ========================================================= */
/* 入口                                                      */
/* ========================================================= */

const MODULES = [
  ["theme-toggle", createThemeToggle],
  ["math-input-shortcuts", createMathInputShortcuts],
  ["tag-hash-fallback", createTagHashFallback],
];

export default {
  onload() {
    const cleanups = [];

    for (let i = 0; i < MODULES.length; i++) {
      const name = MODULES[i][0];
      const factory = MODULES[i][1];
      try {
        const cleanup = factory();
        if (typeof cleanup === "function") cleanups.push(cleanup);
      } catch (err) {
        console.error("[borderless] " + name + " 初始化失败，已跳过", err);
      }
    }

    // Roam 在卸载前调用返回的 cleanup（早于 onunload）；逆序释放，后建先撤。
    return function cleanupAll() {
      for (let i = cleanups.length - 1; i >= 0; i--) {
        try {
          cleanups[i]();
        } catch (err) {
          console.error("[borderless] 清理失败", err);
        }
      }
      cleanups.length = 0;
    };
  },

  onunload() {
    // 全部清理由 onload 返回的 cleanup 完成，此处无需重复。
  },
};
