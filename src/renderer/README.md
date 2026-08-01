# 渲染进程（renderer/）

Vue 3 应用，是 electron-vite 的渲染入口（Vite 根目录）。`pnpm dev` 下通过 `ELECTRON_RENDERER_URL` 加载开发服务器，生产构建加载本地 `index.html`。

## 文件说明

| 路径 | 说明 |
| --- | --- |
| `index.html` | 入口 HTML：CSP、`#app` 挂载点，加载 `/src/main.js` |
| `src/` | 应用源码（见下方） |

## src/ 布局

| 目录 / 文件 | 职责 |
| --- | --- |
| `App.vue` | 应用外壳与全局事件编排 |
| `main.js` | Vue 应用启动 |
| `store.js` | 全局响应式状态、DOM 引用、编辑器非响应式内部状态 |
| `utils.js` | 通用工具（转义、统计、历史快照、滚动同步） |
| `components/` | 展示型 Vue 组件 |
| `composables/` | 复用业务逻辑（`useXxx`） |
| `modules/` | 纯 JS 逻辑（Markdown 解析、高亮、文本变换、文档模型） |
| `styles/` | 全局样式 |

## 约定

- 使用 ES Modules；`@` 别名指向 `src/renderer/src`。
- 组件负责渲染与事件绑定，业务逻辑放入 composables，纯计算放入 modules。
- `window.api` 可能不存在（浏览器回退场景），`useFileSystem.js` 保留了 File System Access API / 隐藏 file input / 下载 Blob 三条降级路径。
