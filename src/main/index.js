const { app, BrowserWindow, Menu, dialog, ipcMain, shell } = require('electron')
const path = require('path')
const fs = require('fs/promises')

let mainWindow = null
let forceClose = false
let hasUnsaved = false
let appMenu = null

function send(action) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('menu:action', action)
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 880,
    minHeight: 600,
    show: false,
    title: 'Markdown Studio',
    backgroundColor: '#ffffff',
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })

  mainWindow.once('ready-to-show', () => {
    mainWindow.show()
  })

  // 外部链接一律交给系统浏览器
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })

  // 有未保存修改时，退出前二次确认
  mainWindow.on('close', (e) => {
    if (forceClose || !hasUnsaved) return
    e.preventDefault()
    const choice = dialog.showMessageBoxSync(mainWindow, {
      type: 'warning',
      buttons: ['放弃修改并退出', '取消'],
      defaultId: 1,
      cancelId: 1,
      title: '有未保存的修改',
      message: '有文档尚未保存，确定要退出吗？',
      detail: '未保存的修改只会保留在本地草稿中。'
    })
    if (choice === 0) {
      forceClose = true
      mainWindow.destroy()
    }
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })

  // 冒烟测试：MDSTUDIO_SMOKE=1 时加载完成后自动检查 UI 并退出
  if (process.env.MDSTUDIO_SMOKE === '1') {
    mainWindow.webContents.on('console-message', (_e, ...args) => {
      const first = args[0]
      const message = first && typeof first === 'object' ? first.message : args[1]
      if (message) console.log('[renderer]', message)
    })
    mainWindow.webContents.on('did-fail-load', (_e, code, desc) => {
      console.error('[smoke] did-fail-load', code, desc)
      app.exit(1)
    })
    mainWindow.webContents.on('render-process-gone', (_e, details) => {
      console.error('[smoke] render-process-gone', details && details.reason)
      app.exit(1)
    })
    mainWindow.webContents.on('did-finish-load', () => {
      setTimeout(async () => {
        try {
          const report = await mainWindow.webContents.executeJavaScript(`
            (async () => {
              const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
              const ta = document.getElementById('editor')
              const checks = {
                ui: !!ta && !!document.getElementById('preview') && !!document.querySelector('.md-body')
              }
              // 输入 markdown，等待防抖渲染
              ta.focus()
              ta.value = '# 测试标题\\n\\n**加粗文本**\\n\\n- 列表项'
              ta.dispatchEvent(new Event('input', { bubbles: true }))
              await sleep(400)
              const preview = document.getElementById('preview')
              checks.previewRendered = preview.innerHTML.includes('<h1') && preview.innerHTML.includes('加粗')
              checks.outline = document.querySelectorAll('#outline-list li').length > 0
              checks.stats = document.getElementById('save-status') !== null
              // 主题切换
              const themeBtn = document.getElementById('btn-theme')
              themeBtn.click()
              checks.theme = document.documentElement.dataset.theme === 'light' ||
                document.documentElement.dataset.theme === 'dark'
              // 新建文档
              document.getElementById('btn-new').click()
              await sleep(200)
              checks.newDoc = document.querySelectorAll('#tabs .tab').length >= 2
              checks.editorCleared = ta.value === ''
              return JSON.stringify(checks)
            })()
          `)
          console.log('[smoke]', report)
          const parsed = JSON.parse(report)
          const ok = Object.values(parsed).every(Boolean)
          console.log('[smoke] result:', ok ? 'PASS' : 'FAIL')
          app.exit(ok ? 0 : 1)
        } catch (err) {
          console.error('[smoke] executeJavaScript failed:', err)
          app.exit(1)
        }
      }, 2500)
    })
  }

  if (process.env.ELECTRON_RENDERER_URL) {
    mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'))
  }
}

function buildMenu() {
  const isMac = process.platform === 'darwin'
  const template = [
    ...(isMac
      ? [{
          label: app.name,
          submenu: [
            { role: 'about' },
            { type: 'separator' },
            { role: 'hide' },
            { role: 'hideOthers' },
            { role: 'unhide' },
            { type: 'separator' },
            { role: 'quit' }
          ]
        }]
      : []),
    {
      label: '文件',
      submenu: [
        { label: '新建文档', accelerator: 'CmdOrCtrl+N', click: () => send('new') },
        { label: '打开文件…', accelerator: 'CmdOrCtrl+O', click: () => send('open') },
        { type: 'separator' },
        { label: '保存', accelerator: 'CmdOrCtrl+S', click: () => send('save') },
        { label: '导出 HTML…', accelerator: 'CmdOrCtrl+Shift+E', click: () => send('export-html') },
        { label: '打印 / 导出 PDF…', accelerator: 'CmdOrCtrl+Shift+P', click: () => send('print') },
        { type: 'separator' },
        { label: '关闭标签页', accelerator: 'CmdOrCtrl+W', click: () => send('close-tab') },
        ...(isMac ? [] : [{ role: 'quit', label: '退出' }])
      ]
    },
    {
      label: '编辑',
      submenu: [
        { label: '撤销', accelerator: 'CmdOrCtrl+Z', click: () => send('undo') },
        { label: '重做', accelerator: 'CmdOrCtrl+Y', click: () => send('redo') },
        { type: 'separator' },
        { label: '查找替换…', accelerator: 'CmdOrCtrl+F', click: () => send('search') },
        { label: '插入链接…', accelerator: 'CmdOrCtrl+K', click: () => send('link') },
        { label: '插入图片…', accelerator: 'CmdOrCtrl+Shift+I', click: () => send('image') },
        { label: '插入代码块', accelerator: 'CmdOrCtrl+Shift+K', click: () => send('code-block') }
      ]
    },
    {
      label: '视图',
      submenu: [
        { label: '仅编辑', type: 'radio', checked: false, click: () => send('mode-editor') },
        { label: '分屏', type: 'radio', checked: true, click: () => send('mode-split') },
        { label: '仅预览', type: 'radio', checked: false, click: () => send('mode-preview') },
        { type: 'separator' },
        { label: '切换大纲面板', accelerator: 'CmdOrCtrl+\\', click: () => send('toggle-sidebar') },
        { label: '切换主题', accelerator: 'CmdOrCtrl+Shift+T', click: () => send('theme') },
        { type: 'separator' },
        { label: '开发者工具', accelerator: 'F12', click: () => mainWindow?.webContents.toggleDevTools() },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' }
      ]
    },
    {
      label: '帮助',
      submenu: [
        { label: '快捷键帮助', accelerator: 'F1', click: () => send('help') },
        {
          label: '关于 Markdown Studio',
          click: () => {
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: '关于',
              message: 'Markdown Studio',
              detail: `版本 ${app.getVersion()}\n基于 Electron + Vue 3 构建的桌面端 Markdown 编辑器。`
            })
          }
        }
      ]
    }
  ]
  appMenu = Menu.buildFromTemplate(template)
  Menu.setApplicationMenu(appMenu)
}

function setMenuMode(mode) {
  if (!appMenu) return
  const viewMenu = appMenu.items.find((item) => item.label === '视图')
  if (!viewMenu) return
  viewMenu.submenu.items.forEach((item) => {
    if (item.type === 'radio' && item.label) {
      item.checked = item.label === { editor: '仅编辑', split: '分屏', preview: '仅预览' }[mode]
    }
  })
}

function registerIpc() {
  // 打开 Markdown / 文本文件
  ipcMain.handle('dialog:open-markdown', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: '打开 Markdown 文件',
      properties: ['openFile', 'multiSelections'],
      filters: [
        { name: 'Markdown / 文本', extensions: ['md', 'markdown', 'mdown', 'mkd', 'txt'] },
        { name: '所有文件', extensions: ['*'] }
      ]
    })
    if (result.canceled || !result.filePaths.length) return []
    const files = []
    for (const filePath of result.filePaths) {
      try {
        const content = await fs.readFile(filePath, 'utf-8')
        files.push({ name: path.basename(filePath), path: filePath, content })
      } catch (err) {
        console.error('读取文件失败:', filePath, err)
      }
    }
    return files
  })

  // 保存 Markdown：已有路径直接写，否则弹保存对话框
  ipcMain.handle('dialog:save-markdown', async (_e, { defaultName, content, filePath } = {}) => {
    let target = filePath
    if (!target) {
      const result = await dialog.showSaveDialog(mainWindow, {
        title: '保存 Markdown 文件',
        defaultPath: defaultName,
        filters: [
          { name: 'Markdown', extensions: ['md', 'markdown', 'txt'] },
          { name: '所有文件', extensions: ['*'] }
        ]
      })
      if (result.canceled || !result.filePath) return null
      target = result.filePath
    }
    await fs.writeFile(target, content, 'utf-8')
    return target
  })

  // 导出独立 HTML
  ipcMain.handle('dialog:export-html', async (_e, { defaultName, content } = {}) => {
    const result = await dialog.showSaveDialog(mainWindow, {
      title: '导出 HTML',
      defaultPath: defaultName,
      filters: [{ name: 'HTML', extensions: ['html'] }]
    })
    if (result.canceled || !result.filePath) return null
    await fs.writeFile(result.filePath, content, 'utf-8')
    return result.filePath
  })

  // 读取拖入的文件（渲染进程拿到路径后调用）
  ipcMain.handle('file:read', async (_e, filePath) => {
    return await fs.readFile(filePath, 'utf-8')
  })

  // 渲染进程同步“是否有未保存修改”标志
  ipcMain.on('app:unsaved', (_e, value) => {
    hasUnsaved = !!value
  })

  // 渲染进程同步视图模式（菜单单选状态）
  ipcMain.on('app:mode', (_e, mode) => {
    setMenuMode(mode)
  })
}

app.whenReady().then(() => {
  registerIpc()
  buildMenu()
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
