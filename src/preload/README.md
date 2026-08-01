# 预加载脚本（preload/）

通过 `contextBridge` 将白名单 API 暴露到渲染进程的 `window.api`，是渲染进程访问 Electron 能力的唯一入口。启用 `contextIsolation` + `sandbox`，渲染进程无 Node 能力。

## window.api 接口

| 方法 | 通道 / 能力 | 说明 |
| --- | --- | --- |
| `openMarkdown()` | `dialog:open-markdown` | 系统对话框打开文件，返回 `{ name, path, content }[]` |
| `saveMarkdown(payload)` | `dialog:save-markdown` | 保存文件，返回目标路径或 `null` |
| `exportHtml(payload)` | `dialog:export-html` | 导出 HTML，返回目标路径或 `null` |
| `readFile(filePath)` | `file:read` | 读取拖入文件的文本内容 |
| `getPathForFile(file)` | `webUtils.getPathForFile` | 拖放时把渲染进程 File 对象解析为磁盘路径 |
| `setUnsaved(hasUnsaved)` | `app:unsaved` | 同步“是否有未保存修改”标记 |
| `setMode(mode)` | `app:mode` | 同步视图模式（菜单单选状态） |
| `onMenuAction(callback)` | `menu:action` | 订阅菜单动作，返回取消订阅函数 |

另暴露 `isElectron`（是否运行在 Electron 中）与 `platform`（进程平台），供渲染进程区分桌面/浏览器回退路径。

## 安全约定

- 只暴露白名单能力，禁止透传 `ipcRenderer` 或 `webUtils` 本身。
- 新增 API 时同步更新本表与 `main/README.md` 的 IPC 清单。
- 渲染进程可能运行在纯浏览器环境（`window.api` 不存在），调用前需做能力检测。
