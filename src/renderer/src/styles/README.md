# 全局样式（styles/）

单个 `style.css` 承载渲染进程全部样式：应用 UI、Markdown 预览排版、代码高亮 token、打印样式。

## 结构

| 区块 | 内容 |
| --- | --- |
| 设计变量 | `:root` 亮色变量 + `[data-theme="dark"]` 暗色变量（颜色、字体、尺寸） |
| 应用布局 | `#topbar`、`#formatbar`、工作区/分栏、`#sidebar`、`#statusbar` |
| 视图模式 | `body.editor-only` / `body.preview-only` 隐藏对应面板 |
| 查找替换 | 搜索面板与预览高亮 `.search-hl` |
| 弹窗 | `.modal` 系列（快捷键帮助、输入弹窗） |
| Markdown 预览 | `.md-body` 下标题、段落、引用、列表、表格、代码块、脚注、图片等排版 |
| 代码高亮 | `.tok-*` token 颜色（注释、字符串、关键字、数字、函数等） |
| 打印 | `@media print`：隐藏应用 chrome，只输出预览内容 |
| 响应式 | 窄窗口下简化布局 |

## 维护约定

- 主题通过 `documentElement.dataset.theme`（`light` / `dark`）切换，新增主题色一律走 CSS 变量。
- 导出 HTML 依赖 `useFileSystem.js` 的 `collectPreviewStyles()`：它只收集选择器包含 `.md-body`、`.tok-`、`:root`、`[data-theme` 的规则。新增预览样式时保持这些前缀，否则导出文件会丢失样式。
- 预览排版类名（`.md-body` 及其子元素）同时被编辑器的实时预览与导出 HTML 使用，改动需两者兼顾。
