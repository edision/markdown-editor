# 主进程（main/）

Electron 主进程入口，CommonJS 模块。当前只有一个文件 `index.js`，负责窗口、菜单、IPC 与系统文件对话框。

## 职责

- **窗口管理**（`createWindow`）：创建 `BrowserWindow`，启用 `contextIsolation`、`sandbox`，禁用 `nodeIntegration`；外部链接一律交给系统浏览器；存在未保存修改时关闭前二次确认。
- **原生菜单**（`buildMenu` / `setMenuMode`）：文件/编辑/视图/帮助四组菜单，通过 `webContents.send('menu:action', action)` 通知渲染进程；视图模式单选状态由渲染进程通过 `app:mode` 同步。
- **IPC 处理器**（`registerIpc`）：
  - `dialog:open-markdown` — 系统对话框打开一个或多个 Markdown/文本文件并读取内容。
  - `dialog:save-markdown` — 有路径直接写文件，无路径弹保存对话框。
  - `dialog:export-html` — 导出独立 HTML。
  - `file:read` — 按路径读取拖入的文件。
  - `app:unsaved` — 接收渲染进程同步的“是否有未保存修改”标记。
  - `app:mode` — 接收视图模式，更新菜单单选状态。
- **冒烟测试**（`MDSTUDIO_SMOKE=1`）：加载完成后向渲染进程注入检查脚本，输出 `[smoke] PASS/FAIL` 并自动退出。

## 改动提示

- 新增菜单动作时，需要同时处理：本文件的菜单模板 → preload 的 `onMenuAction` 通道 → 渲染进程 `App.vue` 的 `onMenuAction` switch。
- 渲染进程仅能调用 preload 白名单 API；新 IPC 通道必须先在 preload 暴露，不要直接放开任意 `ipcRenderer` 能力。
- 冒烟测试依赖渲染进程的 DOM id（`#editor`、`#preview`、`#btn-new` 等），修改前确认不影响 `pnpm smoke`。
