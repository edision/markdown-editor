# Markdown Studio

基于 **Electron + Vue 3 + Vite** 的桌面端 Markdown 编辑器。由零依赖网页原型迁移而来，保留全部原有功能，同时获得桌面端原生能力（系统文件对话框、原生菜单、本地文件读写）。

## 环境要求

- Node.js 20+（推荐使用 fnm 管理）
- pnpm 10+

## 快速开始

```bash
pnpm install
pnpm dev
```

`pnpm dev` 会启动 Vite 开发服务器（渲染进程热更新）并拉起 Electron 窗口。

## 常用命令

| 命令 | 说明 |
| --- | --- |
| `pnpm dev` | 开发模式（热更新 + Electron） |
| `pnpm build` | 构建 main / preload / renderer 到 `out/` |
| `pnpm start` | 预览构建产物 |
| `pnpm smoke` | 构建后运行自动化冒烟测试并自动退出 |
| `pnpm build:win` | 打包 Windows 安装程序（NSIS，输出到 `dist/`） |
| `pnpm build:dir` | 仅生成免安装目录（不产出安装包） |

## 功能一览

- **双栏实时预览**：编辑/分屏/仅预览三种模式，分栏宽度可拖拽调整
- **GFM 语法支持**：标题、粗体、斜体、删除线、高亮、表格、任务列表、嵌套列表、引用、围栏/缩进代码块、脚注、引用式链接、自动链接、转义等
- **代码语法高亮**：内置轻量高亮器，支持 JS/TS、Python、HTML、CSS、JSON、Bash、SQL、Java、C/C++、Go、Rust、YAML
- **格式工具栏**：标题、加粗、斜体、删除线、引用、列表、任务、代码块、链接、图片、表格、分割线、撤销/重做
- **快捷键**：应用内按 `F1` 查看，菜单栏亦提供常用加速键
- **文档管理**：多标签页，新建/打开/关闭；自动保存草稿到本地（重启不丢失）
- **文件读写**：系统文件对话框打开/保存 Markdown；支持拖拽 `.md` 文件打开
- **图片支持**：拖拽或粘贴图片自动转为 Base64 插入；支持外部图片 URL
- **导出**：导出完整 HTML（样式内嵌，可独立分发）、打印/导出 PDF
- **查找替换**：编辑区跳转 + 预览区高亮，支持替换与全部替换
- **目录大纲**：自动提取标题，点击跳转到对应位置
- **统计信息**：字符数、词数、行数、预计阅读时长、光标行列
- **主题**：亮色/暗色/跟随系统，一键切换
- **输入辅助**：成对符号自动补全、回车延续列表、Tab 缩进多行、自动删除配对符号
- **退出保护**：存在未保存修改时，关闭窗口前二次确认

## 项目结构

每个源码子目录均提供 `README.md`，面向 AI Agent 与贡献者，说明模块职责、数据流与维护约定。

```
仓库根目录（E:\Dev\markdown-editor\src）
├── src/
│   ├── main/                 # Electron 主进程（窗口、菜单、IPC、文件对话框）
│   ├── preload/              # preload 脚本（contextBridge 安全暴露 API）
│   └── renderer/             # Vue 3 渲染进程
│       ├── index.html
│       └── src/
│           ├── App.vue       # 应用外壳与全局事件编排
│           ├── components/   # TopBar / FormatBar / EditorPane / PreviewPane / Sidebar / StatusBar / SearchPanel / HelpModal / PromptModal
│           ├── composables/  # useDocuments / useEditor / usePreview / useSearch / useTheme / useFileSystem / usePrompt
│           ├── modules/      # markdown.js（GFM 解析器）、highlight.js（语法高亮）、editorTransform.js（编辑变换）、documentModel.js（文档集合）
│           └── styles/       # 全局样式（UI + 预览主题）
├── electron.vite.config.mjs  # electron-vite 构建配置
├── electron-builder.yml      # Windows 打包配置
└── package.json
```

单元测试与被测源码同目录存放（`*.test.js`），覆盖渲染进程全部源码；覆盖率统计与 90% 全局阈值见 `vitest.config.mjs`，运行 `pnpm test` 校验。

## 安全说明

- 渲染进程开启 `contextIsolation` 与 `sandbox`，禁用 `nodeIntegration`，文件系统能力通过 preload 的 `contextBridge` 白名单 API 暴露。
- 默认对文档中的原始 HTML 进行转义显示，防止意外脚本执行。
- 所有内容均在本机处理，不上传任何数据。
- 自动保存的草稿存放在应用本地存储中。
