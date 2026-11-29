# Borderless — a Roam Research theme & interaction tweaks

A borderless theme for [Roam Research](https://roamresearch.com): a semantic color
system, role-based typography, and small interaction tweaks. Packaged as a Roam Depot
extension so the CSS and JavaScript live in one place.

## Features

- **Semantic theme variables** — day and night palettes driven by `--m-*` tokens, with
  mapped component variables for inputs, popovers, references and the command palette.
- **Role-based type** — separate stacks for title, heading, body, quote, tag, code and
  UI text.
- **Dark mode** — APCA-informed night palette (Lc 60–80, no pure white), toggled through
  a three-state control (auto / light / dark).
- **Component coverage** — Blueprint UI, settings, references, embeds, kanban, diagram,
  Excalidraw, mind map, PDF panels and the command palette.
- **Interaction tweaks**
  - Theme toggle button in the top bar (auto / light / dark, persisted in localStorage).
  - `￥￥` → `$$$$` in block textareas, cursor placed between the math delimiters.
  - Enter inside an unclosed `$$...$$` jumps past the closing delimiter.
  - Tag prefix `#` hidden in display; `data-tag` and references are untouched.

## Install

### As a Roam Depot extension (local development)

1. Open `Settings` → `Roam Depot` and enable developer mode.
2. Under `Developer Extensions`, load this folder.
3. Edit `extension.js` / `extension.css` and reload the extension — no Roam refresh
   needed.

### From the Roam Depot marketplace

Not published yet. The repository follows the structure expected by
[roam-depot](https://github.com/Roam-Research/roam-depot) for submission.

## Layout

```
extension.css   # all styles, including the tag-prefix rules
extension.js    # onload/onunload entry: theme toggle, math input, tag fallback
```

`extension.js` default-exports `{ onload, onunload }`. Every timer, listener and
observer is released in the cleanup returned by `onload`, so reloading during
development does not stack handlers.

## License

MIT. See [LICENSE](LICENSE).

---

## 中文简述

「无边界」Roam 主题：语义化配色（日间 / 夜间双套变量）、按角色分配的字体栈、全局组件
覆盖，外加四项交互增强（顶栏三态主题切换、`￥￥` → `$$$$`、`$$` 内回车跳出、隐藏标签
`#` 前缀）。CSS 与 JS 统一收在 Depot 扩展中，开发模式加载本目录即可迭代。
