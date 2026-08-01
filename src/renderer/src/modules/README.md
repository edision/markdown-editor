# 纯逻辑模块（modules/）

零依赖的纯 JS 模块：不引用 `store`、DOM、Electron，可整体单元测试。测试文件与被测模块同目录，命名 `*.test.js`，用 `pnpm test`（vitest）运行。

## 模块清单

| 文件 | 职责 |
| --- | --- |
| `markdown.js` | 零依赖 GFM 风格 Markdown 解析器：`Markdown.parse(src, { allowHtml })` 返回 `{ html, toc }`；默认转义 HTML，安全优先 |
| `highlight.js` | 轻量代码语法高亮器：`Highlight.highlight(code, lang)` 输出带 `tok-*` 类的 HTML；支持 JS/TS、Python、HTML、CSS、JSON、Bash、SQL、Java、C/C++、Go、Rust、YAML 及别名 |
| `editorTransform.js` | 编辑器文本变换核心：`edit(state, id, params)` 命令通道 + `editKey(state, keyEvent)` 键盘通道。纯计算，返回 `{ text, start, end, changed, needsInput? }`，不触碰 DOM |
| `documentModel.js` | 文档集合纯操作：`hasUnsaved(docs)`、`removeDocument(docs, activeId, id)`，关闭文档后的激活策略集中于此 |

## 关键契约

- 编辑器状态契约：`{ text, start, end }`，`0 <= start <= end <= text.length`，调用方不可变。
- `edit` 需要用户输入时返回 `needsInput`（如链接、图片、代码块语言），由 `usePrompt` 弹窗后继续。
- `changed === false` 表示核心不处理该输入，调用方应放行浏览器默认行为。
- `markdown.js` 默认 `allowHtml: false`；如需放行原始 HTML，只能从 `usePreview` 显式传参，不要改变默认安全行为。

## 修改建议

涉及解析/变换逻辑时，先在对应 `*.test.js` 中补充用例再改实现（参见 `editorTransform.test.js` 的覆盖模式）。

四个模块均有完整测试：`editorTransform.test.js`、`documentModel.test.js` 覆盖全部命令/键盘通道与文档集合操作；`markdown.test.js` 覆盖标题、列表、表格、代码块、引用、脚注、行内语法与 HTML 安全策略；`highlight.test.js` 覆盖全部支持语言的关键模式与别名归一化。
