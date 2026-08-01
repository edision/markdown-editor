# 组件（components/）

渲染进程的展示型 Vue 组件，PascalCase 命名。组件保持薄、少逻辑：事件处理委托给 composables，状态来自 `store.js`。

## 组件清单

| 组件 | 职责 |
| --- | --- |
| `TopBar.vue` | 品牌区、文档标签页、新建/打开/保存/导出/打印、大纲/主题/帮助按钮 |
| `FormatBar.vue` | 格式化命令按钮（标题、加粗、列表、链接等）、撤销/重做、查找、视图模式切换 |
| `Sidebar.vue` | 大纲（点击跳转编辑区对应行）与文档列表两个面板 |
| `EditorPane.vue` | 编辑区 `textarea`：输入同步、滚动同步、图片粘贴转 Base64 |
| `PreviewPane.vue` | 渲染 `store.previewHtml`（`v-html`），滚动与编辑区双向同步 |
| `StatusBar.vue` | 保存状态、光标行列、字符/词/行/阅读时长统计 |
| `SearchPanel.vue` | 查找/替换 UI，Enter 下一个、Shift+Enter 上一个、Esc 关闭 |
| `HelpModal.vue` | F1 快捷键帮助弹窗 |
| `PromptModal.vue` | 自定义输入弹窗（Electron 下替代 `window.prompt`） |

## 注意事项

- 冒烟测试通过固定 DOM id（如 `#editor`、`#preview`、`#btn-new`、`#btn-theme`、`#tabs`）定位元素，重命名需同步更新 `src/main/index.js` 的冒烟脚本。
- 样式由 `styles/style.css` 中的 id/类选择器控制；新增组件时优先复用现有 `.btn`、`.modal` 等类。

## 测试

- 每个组件同目录配有 `*.test.js`（vitest + `@vue/test-utils` + jsdom），覆盖挂载渲染、事件分发与 store 联动。
- 组件测试通过 `mount` 挂载真实组件树；依赖 composables 的组件测试会用 `vi.mock` 隔离外部副作用（如文件系统、主题、编辑器命令）。
- `App.vue` 的集成测试挂载完整应用树（`attachTo: document.body`），覆盖菜单动作分发、全局键盘/拖放/卸载事件与分栏拖拽。
- 运行 `pnpm test` 执行全部单元测试；覆盖率统计与 90% 阈值配置见根目录 `vitest.config.mjs`。
