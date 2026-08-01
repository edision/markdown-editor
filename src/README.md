# 源码目录（src/）

Markdown Studio 的 Electron 源码按进程拆分，由 electron-vite 统一构建，产物输出到 `out/`。

## 目录总览

| 目录 | 进程 / 模块 | 说明 |
| --- | --- | --- |
| `main/` | 主进程（CommonJS） | 窗口生命周期、原生菜单、IPC 处理器、系统文件对话框、冒烟测试驱动 |
| `preload/` | 预加载脚本（CommonJS） | 通过 `contextBridge` 暴露白名单 API，是渲染进程访问文件系统与菜单的唯一通道 |
| `renderer/` | 渲染进程（ESM + Vue 3） | 全部 UI 与业务逻辑，含组件、composable、纯逻辑模块与全局样式 |

## 数据流概览

1. 用户在渲染进程操作（菜单、按钮、键盘、拖拽）。
2. 需要系统能力时经 `window.api`（preload 暴露）调用 IPC。
3. 主进程处理 IPC：读写文件、弹出系统对话框、维护“未保存”标记与菜单选中态。
4. 文本变换、Markdown 解析、语法高亮等纯逻辑放在 `renderer/src/modules/`，由 composables 调用后写回 store 与 DOM。

## 约定

- 主进程与 preload 使用 CommonJS（`require`），渲染进程使用 ES Modules（`import`）。
- 渲染进程内 `@` 别名指向 `src/renderer/src`。
- 新增源码目录时，请同步维护本 README 与仓库根 README 的项目结构图。

## 相关文档

- 仓库根 `README.md`：功能清单、构建/测试命令、安全说明。
- `AGENTS.md`：贡献指南（代码风格、测试、提交规范）。
