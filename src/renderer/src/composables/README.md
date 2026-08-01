# Composables（composables/）

可复用业务逻辑，统一 `use` 前缀。它们是组件与纯逻辑模块之间的编排层。

## 清单与职责

| 文件 | 职责 |
| --- | --- |
| `useDocuments.js` | 文档生命周期：新建/切换/关闭、会话（localStorage）保存与恢复、自动保存调度、欢迎文档、未保存标记同步 |
| `useEditor.js` | 编辑器门面：撤销/重做、快捷键分发（视图切换/侧栏/文本键）、命令入口 `execCommand`、侧栏开关 |
| `useEditorAdapter.js` | `editorTransform` 的薄适配层：读写 textarea 状态、调用核心变换、推历史、调度渲染/自动保存 |
| `useFileSystem.js` | 打开/保存/导出/打印/拖放：Electron IPC 优先，浏览器 API 降级；导出 HTML 时收集预览样式 |
| `usePreview.js` | 防抖调度 + 执行 Markdown 渲染，把 `{ html, toc }` 写入 store |
| `usePrompt.js` | Promise 化的输入弹窗状态机（替代 `window.prompt`） |
| `useSearch.js` | 查找/替换：编辑区定位、预览区高亮（`.search-hl`）、替换单处/全部 |
| `useTheme.js` | 亮/暗/跟随系统三态主题切换，写入 `documentElement.dataset.theme` 并持久化 |

## 依赖方向

组件 → composables → modules（纯逻辑）/ `window.api`（系统能力）/ `store.js`（状态）。

`useEditor.js` 只保留 UI 级快捷键，文本变换统一委托给 `useEditorAdapter.js` → `editorTransform.js`，避免 DOM 逻辑渗入纯模块。

## 测试

- 每个 composable 同目录配有 `*.test.js`，覆盖正常路径、取消/失败路径与边界分支。
- 测试通过 `vi.mock` 隔离模块外部依赖（Electron API、文件选择器、定时器、其他 composables），DOM 交互使用 jsdom 环境。
- 共享单例 `store` 在 `beforeEach` 中重置，避免用例间状态泄漏。
