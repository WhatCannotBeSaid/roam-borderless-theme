# Roam Borderless Theme

> A borderless reading experience for [Roam Research](https://roamresearch.com), packaged
> as a Roam Depot extension.

This repository contains one theme, shipped the way Roam Depot expects: a single
`extension.css` for all styling and a single `extension.js` for the behavior that CSS
cannot express. No build step, no runtime dependencies.

## What it is

The visual layer is a traditional-Chinese palette (colors taken from
[colors.masantu.com](https://colors.masantu.com)) applied through a semantic variable
system: day and night palettes share the same `--m-*` tokens, so component rules never
know which mode is active. Typography is role-based — title, heading, body, quote, tag,
code and UI text each get their own stack — and the theme deliberately keeps Roam's
native block structure intact.

## Features

- **Day / night palettes** — one variable set per mode, APCA-conscious night colors
  (Lc 60–80, no pure white). Switching is handled by the theme toggle below.
- **Role-based typography** — separate font stacks for page title, headings, body,
  blockquote, tags, code and interface chrome.
- **Component coverage** — Blueprint UI (menus, popovers, dialogs, inputs, toasts),
  settings and extension marketplace, command palette, references and inline
  references, embeds and queries, kanban, diagram, Excalidraw, mind map, PDF panels.
- **Interaction tweaks**
  - Top-bar theme toggle with three states: auto (follows system), light, dark.
    The choice is persisted in `localStorage` and survives reloads.
  - `￥￥` → `$$$$`: typing two full-width yen signs in a block textarea inserts a
    math pair and places the cursor between the delimiters.
  - Enter inside an unclosed `$$...$$` jumps the cursor past the closing delimiter
    instead of creating a new block.
  - Tag prefix `#` is hidden in display only; `data-tag` and reference relationships
    are untouched.

## Install

### Developer mode (local development)

1. In Roam, open `Settings` → `Roam Depot` and enable **developer mode**.
2. Under `Developer Extensions`, load the folder that contains this README.
3. Edit `extension.css` or `extension.js`, then reload the extension — no page
   refresh needed.

### Roam Depot marketplace

Not published yet. The layout follows the
[roam-depot](https://github.com/Roam-Research/roam-depot) extension structure, so the
repository can be submitted as-is.

## File layout

```
extension.css   # every style rule, organized by chapter (variables, typography,
                # components, dark mode, references, command palette, ...)
extension.js    # default-exports { onload, onunload }
```

`extension.js` keeps only what needs JavaScript: the theme toggle (including
`.excalidraw` theme sync), the math input shortcuts, and a runtime fallback that hides
the tag `#` prefix in Roam versions where CSS alone does not reach it. Everything it
starts — timers, observers, media-query listeners, the injected top-bar button — is
released in the cleanup function returned by `onload`, so enabling, disabling and
reloading the extension in one session does not stack state.

## Notes and limitations

- **Fonts must be installed locally.** The stacks reference commercial faces
  (Domaine Display, Tiempos Text, Calligraph421, etc.) with CJK system-font fallbacks;
  without the installed fonts the theme falls back and metrics will differ.
- **Colors are constrained to one palette.** All hues come from the masantu traditional
  Chinese color set; changing a color means picking another value from that set rather
  than inventing one.
- **The `#`-hiding fallback only rewrites rendered text.** Roam re-renders blocks from
  source, so saved content is never modified.
- **Tag styling targets specific tags.** The academic tag colors (theorem, definition,
  proof, problem, counter, assumption) are matched by `data-tag`; renaming those tags
  drops the special styling.

## License

MITNC-1.0 — see [LICENSE](LICENSE).

---

## 中文简述

「无边界」Roam 主题。配色取自 [colors.masantu.com](https://colors.masantu.com) 的中国传统色，
经语义变量统一管理日间与夜间两套色板；字体按角色分栈。除样式外附带四个交互增强：顶栏三态
主题切换（自动 / 日间 / 夜间）、`￥￥` 转 `$$$$` 并定位光标、`$$` 公式内回车跳出闭合符、隐藏
标签 `#` 前缀。代码按 Depot 扩展组织，开发模式加载本目录即可修改调试。

字体需本机安装，未安装时按回退链降级；所有色值只允许从上述色卡选取。
