# 渲染进程源码（renderer/src/）

Vue 3 应用核心。整体结构：`store` 持有全局状态，`components` 负责渲染，`composables` 编排业务逻辑，`modules` 提供纯函数，`utils.js` 提供共享工具。

## 核心文件

| 文件 | 职责 |
| --- | --- |
| `main.js` | `createApp(App).mount('#app')`，引入全局样式 |
| `store.js` | 响应式 `store`（文档、模式、主题、大纲、统计、搜索等）、`activeDoc` 计算属性、`dom` 命令式引用、`editorState`（历史/同步锁/定时器） |
| `utils.js` | `escapeHtml`、`uid`、文件名校验、保存状态、光标与统计、撤销/重做快照、编辑/预览滚动同步、跳转指定行 |
| `App.vue` | 应用外壳：布局组装、菜单动作分发、视图模式/主题/分栏 watcher、分栏拖拽、全局键盘/拖放/卸载事件、会话恢复 |

## 数据流

1. 用户输入/点击触发组件事件。
2. composable 读取 `store` / `dom.editor` 状态，调用 `modules` 中的纯函数或 `window.api`。
3. 结果写回 `store` 或 textarea，再通过 `usePreview` 调度渲染、`useDocuments` 调度自动保存。
4. `App.vue` 的 watcher 把状态同步到 DOM 类名、主题、菜单与本地存储。

## 命名与维护约定

- 组件 PascalCase（`TopBar.vue`），composable `useXxx`（`useDocuments.js`），纯模块小写驼峰（`markdown.js`）。
- 新业务逻辑优先放 composables；纯计算优先放 modules 并配 `*.test.js`。
- 冒烟测试依赖的 DOM id 不要随意改动（见 `main/index.js` 的 `MDSTUDIO_SMOKE` 检查项）。

## 测试

- 单元测试使用 vitest（`pnpm test`），环境为 jsdom（`vitest.config.mjs`），组件测试基于 `@vue/test-utils`。
- 测试文件与被测文件同目录、命名 `*.test.js`，覆盖 `modules`、`composables`、`components`、`utils.js`、`store.js` 与 `App.vue`。
- 覆盖率由 `vitest.config.mjs` 统一统计（`src/**/*.{js,vue}`），全局阈值：Statements/Branches/Functions/Lines 均不低于 90%。
