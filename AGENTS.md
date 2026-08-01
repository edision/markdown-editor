# Repository Guidelines

Markdown Studio 是基于 Electron + Vue 3 + electron-vite 的桌面端 Markdown 编辑器，使用 pnpm 管理依赖。本文件为贡献者指南。

## 项目结构与模块组织

```
src/
├── main/       # Electron 主进程：窗口、菜单、IPC、系统文件对话框
├── preload/    # contextBridge 白名单 API，安全暴露文件系统能力
└── renderer/   # Vue 3 渲染进程
    └── src/
        ├── components/   # Vue 组件（PascalCase，如 TopBar.vue）
        ├── composables/  # 复用逻辑（useXxx，如 useDocuments.js）
        ├── modules/      # 纯 JS 模块（markdown.js、highlight.js）
        └── styles/       # 全局样式
```

构建产物输出到 `out/`，Windows 安装包输出到 `dist/`。

## 构建、测试与开发命令

- Node 环境由 fnm 管理（`fnm env --use-on-cd` 初始化当前 shell，默认版本 v22）。请始终使用 fnm 提供的 Node，不要使用便携版 Node 或自行修改系统 PATH 中的 Node。
- `pnpm install` — 安装依赖（需要 Node.js 20+、pnpm 10+）
- `pnpm dev` — 开发模式：渲染进程热更新并启动 Electron 窗口
- `pnpm build` — 构建 main / preload / renderer 到 `out/`
- `pnpm test` — 运行 vitest 单元测试
- `pnpm start` — 预览构建产物
- `pnpm smoke` — 构建后运行自动化冒烟测试并自动退出
- `pnpm build:win` / `pnpm build:dir` — 打包 NSIS 安装包 / 生成免安装目录

Makefile 提供等价目标（`make dev`、`make smoke`、`make clean` 等）。

## 代码风格与命名约定

- 2 空格缩进，字符串使用单引号。
- 主进程与 preload 使用 CommonJS（`require`），渲染进程使用 ES Modules（`import`）。
- Vue 组件文件用 PascalCase（如 `TopBar.vue`）；composables 用 `use` 前缀（如 `useTheme.js`）；纯逻辑模块用小写驼峰（如 `markdown.js`）。
- 渲染进程内可用 `@` 别名指向 `src/renderer/src`。
- 项目未配置 ESLint/Prettier，改动时保持与现有代码一致的风格。

## 文档同步约定

- 每个源码目录（`src/`、`src/main/`、`src/preload/`、`src/renderer/`、`src/renderer/src/` 及其子目录）均维护 `README.md`，供 AI Agent 与贡献者快速理解模块职责、数据流与维护约定。
- 源码发生变更时，必须同步更新所在目录 `README.md` 中对应的描述：新增/删除/重命名文件、修改职责或接口、调整数据流与关键契约、变更冒烟测试依赖的 DOM id 等，都要反映到文档中。
- 目录结构发生变化时，还需同步维护仓库根 `README.md` 的项目结构图。
- README 与实现保持一致是提交的一部分；PR 中应包含受影响的 README 更新。

## 测试指南

- 单元测试使用 vitest：`pnpm test`（测试文件与被测模块同目录，命名 `*.test.js`，如 `modules/editorTransform.test.js`）。
- 冒烟测试：`pnpm smoke`（以 `MDSTUDIO_SMOKE=1` 启动应用并自动退出）。
- 提交前至少运行一次 `pnpm test` 与 `pnpm smoke`；涉及打包配置的改动需运行 `pnpm build:dir` 验证。

## 提交与 Pull Request 指南

- Commit message 遵循 Conventional Commits 规范，描述使用中文，如 `feat: 新增导出 PDF 功能`。常用类型：`feat`、`fix`、`chore`、`docs`、`refactor`、`build`、`test`。
- PR 需包含：改动背景与方案说明、关联的 issue 编号（如有）、UI 改动附前后截图、冒烟测试验证结果。

## 安全注意事项

- 渲染进程启用 `contextIsolation` 与 `sandbox`，禁用 `nodeIntegration`；文件系统能力只能通过 preload 白名单 API 访问。
- 预览默认转义原始 HTML，防止脚本执行；所有内容仅在本机处理，不得引入外部数据上报。

## Agent skills

### Issue tracker

Issues 和 PRD 存放在 GitHub Issues，所有操作通过 `gh` CLI 完成。参见 `docs/agents/issue-tracker.md`。

### Triage labels

使用默认五标签词汇表：`needs-triage`、`needs-info`、`ready-for-agent`、`ready-for-human`、`wontfix`。参见 `docs/agents/triage-labels.md`。

### Domain docs

单上下文布局：根目录一个 `CONTEXT.md` + `docs/adr/`。参见 `docs/agents/domain.md`。
